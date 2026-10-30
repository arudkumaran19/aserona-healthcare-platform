using System;
using System.IO;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;

namespace Aserona.Api.Middleware;

public sealed class IdempotencyMiddleware
{
    private const string IdempotencyHeaderName = "X-Idempotency-Key";
    private readonly RequestDelegate _next;
    private readonly IMemoryCache _cache;
    private readonly ILogger<IdempotencyMiddleware> _logger;

    public IdempotencyMiddleware(RequestDelegate next, IMemoryCache cache, ILogger<IdempotencyMiddleware> logger)
    {
        _next = next;
        _cache = cache;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        if (!HttpMethods.IsPost(context.Request.Method) &&
            !HttpMethods.IsPut(context.Request.Method) &&
            !HttpMethods.IsPatch(context.Request.Method))
        {
            await _next(context);
            return;
        }

        if (!context.Request.Headers.TryGetValue(IdempotencyHeaderName, out var idempotencyKey) ||
            string.IsNullOrWhiteSpace(idempotencyKey))
        {
            await _next(context);
            return;
        }

        var keyString = idempotencyKey.ToString();
        var key = $"idemp:{keyString}";

        if (_cache.TryGetValue(key, out CachedResponse? cachedResponse) && cachedResponse != null)
        {
            _logger.LogInformation("Idempotent request replayed for key {Key}", keyString);
            context.Response.StatusCode = cachedResponse.StatusCode;
            context.Response.ContentType = cachedResponse.ContentType;
            context.Response.Headers["X-Idempotency-Replay"] = "true";
            context.Response.Headers[IdempotencyHeaderName] = keyString;

            if (cachedResponse.Body != null && cachedResponse.Body.Length > 0)
            {
                await context.Response.Body.WriteAsync(cachedResponse.Body);
            }
            return;
        }

        var originalBodyStream = context.Response.Body;
        using var memoryStream = new MemoryStream();
        context.Response.Body = memoryStream;

        try
        {
            await _next(context);

            memoryStream.Seek(0, SeekOrigin.Begin);
            var responseBody = memoryStream.ToArray();

            if (context.Response.StatusCode >= 200 && context.Response.StatusCode < 500)
            {
                var entry = new CachedResponse(
                    context.Response.StatusCode,
                    context.Response.ContentType ?? "application/json",
                    responseBody);

                _cache.Set(key, entry, TimeSpan.FromHours(24));
            }

            memoryStream.Seek(0, SeekOrigin.Begin);
            await memoryStream.CopyToAsync(originalBodyStream);
        }
        finally
        {
            context.Response.Body = originalBodyStream;
        }
    }

    private sealed record CachedResponse(int StatusCode, string ContentType, byte[] Body);
}
