using System;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Aserona.Api.Features.Compliance.Audit;

/// <summary>
/// Continuous background integrity verification daemon (REC-CRIT-03).
/// Periodically verifies the immutable cryptographic hash chain of all system audit logs
/// from genesis to head, raising alerts if sequence gaps or tampering are detected.
/// </summary>
public sealed class AuditIntegrityBackgroundService : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<AuditIntegrityBackgroundService> _logger;
    private readonly TimeSpan _checkInterval;

    public AuditIntegrityBackgroundService(
        IServiceScopeFactory scopeFactory,
        ILogger<AuditIntegrityBackgroundService> logger,
        TimeSpan? checkInterval = null)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
        _checkInterval = checkInterval ?? TimeSpan.FromHours(1);
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("AuditIntegrityBackgroundService started. Periodic check interval: {Interval}", _checkInterval);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await PerformIntegrityCheckAsync(stoppingToken);
            }
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
            {
                _logger.LogError(ex, "Error occurred during scheduled 21 CFR Part 11 audit chain verification.");
            }

            try
            {
                await Task.Delay(_checkInterval, stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
        }

        _logger.LogInformation("AuditIntegrityBackgroundService is stopping.");
    }

    public async Task<AuditChainVerificationResult> PerformIntegrityCheckAsync(CancellationToken ct = default)
    {
        using var scope = _scopeFactory.CreateScope();
        var integrityService = scope.ServiceProvider.GetRequiredService<IAuditIntegrityService>();

        var result = await integrityService.VerifyChainIntegrityAsync(ct: ct);

        if (!result.IsChainIntact)
        {
            _logger.LogCritical(
                "[21 CFR PART 11 TAMPER ALERT] Audit chain integrity violation detected! Broken Sequence: {Seq}, Anomaly: {Anomaly}, Expected Hash: {Expected}, Actual Hash: {Actual}",
                result.BrokenSequenceNumber,
                result.DetectedAnomaly,
                result.ExpectedHash,
                result.ActualHash);
        }
        else
        {
            _logger.LogInformation(
                "[21 CFR Part 11 Audit Verified] Verified {Count} immutable audit records. Merkle Root: {Root}",
                result.TotalRecordsVerified,
                result.LatestRootHash);
        }

        return result;
    }
}

