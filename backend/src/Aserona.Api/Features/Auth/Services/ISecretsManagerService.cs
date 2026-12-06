using System;
using System.Collections.Concurrent;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace Aserona.Api.Features.Auth.Services;

public interface ISecretsManagerService
{
    Task<string?> GetSecretAsync(string secretName, CancellationToken ct = default);
    Task SetSecretAsync(string secretName, string secretValue, CancellationToken ct = default);
    string GetProviderName();
}

public sealed class SecretsManagerService : ISecretsManagerService
{
    private readonly IConfiguration _configuration;
    private readonly ILogger<SecretsManagerService> _logger;
    private readonly ConcurrentDictionary<string, string> _inMemoryCache = new();
    private readonly string _providerName;

    public SecretsManagerService(IConfiguration configuration, ILogger<SecretsManagerService> logger)
    {
        _configuration = configuration;
        _logger = logger;
        _providerName = _configuration["SecretsManager:Provider"] ?? "LocalEncryptedStore";
    }

    public string GetProviderName() => _providerName;

    public Task<string?> GetSecretAsync(string secretName, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(secretName)) return Task.FromResult<string?>(null);

        if (_inMemoryCache.TryGetValue(secretName, out var cached))
        {
            return Task.FromResult<string?>(cached);
        }

        // 1. Check cloud provider environment variables / configuration keys
        var configured = _configuration[$"Secrets:{secretName}"] ?? _configuration[secretName];
        if (!string.IsNullOrEmpty(configured))
        {
            _inMemoryCache[secretName] = configured;
            return Task.FromResult<string?>(configured);
        }

        _logger.LogInformation("Secret {SecretName} requested from provider {Provider}", secretName, _providerName);
        return Task.FromResult<string?>(null);
    }

    public Task SetSecretAsync(string secretName, string secretValue, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(secretName)) throw new ArgumentNullException(nameof(secretName));
        _inMemoryCache[secretName] = secretValue;
        _logger.LogInformation("Secret {SecretName} updated in provider {Provider}", secretName, _providerName);
        return Task.CompletedTask;
    }
}

