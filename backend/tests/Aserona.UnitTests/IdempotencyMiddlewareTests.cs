using System.IO;
using System.Text;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging.Abstractions;
using Aserona.Api.Middleware;
using Xunit;

namespace Aserona.UnitTests;

public sealed class IdempotencyMiddlewareTests
{
    [Fact]
    public async Task GetRequests_BypassIdempotencyProcessing()
    {
        var cache = new MemoryCache(new MemoryCacheOptions());
        var executionCount = 0;
        var middleware = new IdempotencyMiddleware(
            async context =>
            {
                executionCount++;
                context.Response.StatusCode = 200;
                await context.Response.WriteAsync("OK");
            },
            cache,
            NullLogger<IdempotencyMiddleware>.Instance);

        var context1 = new DefaultHttpContext();
        context1.Request.Method = "GET";
        context1.Request.Headers["X-Idempotency-Key"] = "KEY-001";
        context1.Response.Body = new MemoryStream();

        await middleware.InvokeAsync(context1);

        var context2 = new DefaultHttpContext();
        context2.Request.Method = "GET";
        context2.Request.Headers["X-Idempotency-Key"] = "KEY-001";
        context2.Response.Body = new MemoryStream();

        await middleware.InvokeAsync(context2);

        Assert.Equal(2, executionCount);
    }

    [Fact]
    public async Task PostRequests_WithIdempotencyKey_ReplaysCachedResponseOnDuplicate()
    {
        var cache = new MemoryCache(new MemoryCacheOptions());
        var executionCount = 0;
        var middleware = new IdempotencyMiddleware(
            async context =>
            {
                executionCount++;
                context.Response.StatusCode = 201;
                context.Response.ContentType = "application/json";
                await context.Response.WriteAsync("{\"status\":\"Created\",\"orderId\":\"ORD-123\"}");
            },
            cache,
            NullLogger<IdempotencyMiddleware>.Instance);

        // First Request
        var context1 = new DefaultHttpContext();
        context1.Request.Method = "POST";
        context1.Request.Headers["X-Idempotency-Key"] = "IDEMP-KEY-999";
        context1.Response.Body = new MemoryStream();

        await middleware.InvokeAsync(context1);

        Assert.Equal(1, executionCount);
        Assert.Equal(201, context1.Response.StatusCode);
        context1.Response.Body.Seek(0, SeekOrigin.Begin);
        var body1 = await new StreamReader(context1.Response.Body).ReadToEndAsync();
        Assert.Contains("ORD-123", body1);

        // Duplicate Replay Request with identical Idempotency Key
        var context2 = new DefaultHttpContext();
        context2.Request.Method = "POST";
        context2.Request.Headers["X-Idempotency-Key"] = "IDEMP-KEY-999";
        context2.Response.Body = new MemoryStream();

        await middleware.InvokeAsync(context2);

        // Execution count MUST remain 1 because it replayed from cache
        Assert.Equal(1, executionCount);
        Assert.Equal(201, context2.Response.StatusCode);
        Assert.Equal("true", context2.Response.Headers["X-Idempotency-Replay"].ToString());
        context2.Response.Body.Seek(0, SeekOrigin.Begin);
        var body2 = await new StreamReader(context2.Response.Body).ReadToEndAsync();
        Assert.Equal(body1, body2);
    }
}

