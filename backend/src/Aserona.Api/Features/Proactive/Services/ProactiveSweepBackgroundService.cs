namespace Aserona.Api.Features.Proactive.Services;

using System;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

public class ProactiveSweepBackgroundService : BackgroundService
{
    private readonly IServiceProvider _serviceProvider;
    private readonly ILogger<ProactiveSweepBackgroundService> _logger;
    private readonly TimeSpan _interval = TimeSpan.FromHours(1);

    public ProactiveSweepBackgroundService(
        IServiceProvider serviceProvider,
        ILogger<ProactiveSweepBackgroundService> logger)
    {
        _serviceProvider = serviceProvider;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("ProactiveSweepBackgroundService started. Scheduled interval: {Hours} hour(s).", _interval.TotalHours);

        // Initial delay to let migrations and seed data finish startup
        await Task.Delay(TimeSpan.FromSeconds(10), stoppingToken);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = _serviceProvider.CreateScope();
                var sweepService = scope.ServiceProvider.GetRequiredService<IProactiveSweepService>();
                var summary = await sweepService.RunAutonomousSweepAsync(stoppingToken);

                _logger.LogInformation(
                    "[Proactive Sweep] Evaluated: {Evaluated}, New: {New}, Active: {Active}, Critical: {Critical}",
                    summary.TotalRisksEvaluated,
                    summary.NewRisksDetected,
                    summary.ActiveRisksCount,
                    summary.CriticalCount);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error executing autonomous proactive sweep iteration.");
            }

            try
            {
                await Task.Delay(_interval, stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
        }
    }
}

