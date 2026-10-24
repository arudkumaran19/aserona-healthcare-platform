namespace Aserona.Api.Features.Demand.Services;

using System;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

public class ForecastCalibrationBackgroundService : BackgroundService
{
    private readonly IServiceProvider _serviceProvider;
    private readonly ILogger<ForecastCalibrationBackgroundService> _logger;
    private readonly TimeSpan _interval = TimeSpan.FromHours(24);

    public ForecastCalibrationBackgroundService(
        IServiceProvider serviceProvider,
        ILogger<ForecastCalibrationBackgroundService> logger)
    {
        _serviceProvider = serviceProvider;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("ForecastCalibrationBackgroundService initialized. Scheduled interval: {IntervalHours} hours.", _interval.TotalHours);

        // Initial delay to let application start up and migrations apply
        await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = _serviceProvider.CreateScope();
                var calibrationService = scope.ServiceProvider.GetRequiredService<ForecastCalibrationService>();
                var result = await calibrationService.CalibrateAsync(stoppingToken);

                _logger.LogInformation(
                    "[Brier Calibration] BrierScore={BrierScore}, R_agent={Reliability}, Evaluated={Count}",
                    result.BrierScore,
                    result.CalibratedAgentReliability,
                    result.EvaluatedForecastCount);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Unexpected error in ForecastCalibrationBackgroundService iteration.");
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

        _logger.LogInformation("ForecastCalibrationBackgroundService is shutting down.");
    }
}
