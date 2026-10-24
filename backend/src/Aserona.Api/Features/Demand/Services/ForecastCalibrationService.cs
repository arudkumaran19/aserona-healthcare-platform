namespace Aserona.Api.Features.Demand.Services;

using System;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

public record ForecastCalibrationResult(
    double BrierScore,
    double CalibratedAgentReliability,
    int EvaluatedForecastCount,
    double MeanAbsoluteError,
    DateTime LastCalibratedAt,
    string Status);

public interface IForecastCalibrationStore
{
    ForecastCalibrationResult CurrentCalibration { get; }
    void Update(ForecastCalibrationResult result);
}

public class InMemoryForecastCalibrationStore : IForecastCalibrationStore
{
    private ForecastCalibrationResult _current = new(
        BrierScore: 0.08,
        CalibratedAgentReliability: 0.92,
        EvaluatedForecastCount: 0,
        MeanAbsoluteError: 0.0,
        LastCalibratedAt: DateTime.UtcNow,
        Status: "INITIALIZED");

    public ForecastCalibrationResult CurrentCalibration => _current;

    public void Update(ForecastCalibrationResult result)
    {
        _current = result;
    }
}

public class ForecastCalibrationService
{
    private readonly AseronaDbContext _db;
    private readonly IForecastCalibrationStore _store;
    private readonly ILogger<ForecastCalibrationService> _logger;

    public ForecastCalibrationService(
        AseronaDbContext db,
        IForecastCalibrationStore store,
        ILogger<ForecastCalibrationService> logger)
    {
        _db = db;
        _store = store;
        _logger = logger;
    }

    public ForecastCalibrationResult GetLatestCalibration() => _store.CurrentCalibration;

    public async Task<ForecastCalibrationResult> CalibrateAsync(CancellationToken cancellationToken = default)
    {
        _logger.LogInformation("Starting automated 14-day forecast calibration and Brier score evaluation...");

        var now = DateTime.UtcNow;
        var pastForecasts = await _db.DemandForecasts
            .AsNoTracking()
            .Where(f => f.ForecastDate <= now)
            .OrderByDescending(f => f.ForecastDate)
            .Take(200)
            .ToListAsync(cancellationToken);

        if (pastForecasts.Count == 0)
        {
            _logger.LogInformation("No matured forecasts found for calibration. Preserving baseline reliability (0.92).");
            var baseline = new ForecastCalibrationResult(
                BrierScore: 0.08,
                CalibratedAgentReliability: 0.92,
                EvaluatedForecastCount: 0,
                MeanAbsoluteError: 0.0,
                LastCalibratedAt: now,
                Status: "INSUFFICIENT_HISTORIC_DATA_PRESERVED_BASELINE");
            _store.Update(baseline);
            return baseline;
        }

        double totalSquaredError = 0.0;
        double totalAbsError = 0.0;
        int evaluatedCount = 0;

        foreach (var forecast in pastForecasts)
        {
            // Sum actual consumption over the horizon window
            var actualDemandDecimal = await _db.ConsumptionRecords
                .AsNoTracking()
                .Where(c => c.FacilityId == forecast.FacilityId &&
                            c.MedicineId == forecast.MedicineId &&
                            c.ConsumptionDate >= forecast.GeneratedAt &&
                            c.ConsumptionDate <= forecast.ForecastDate)
                .SumAsync(c => (decimal?)c.QuantityUsed, cancellationToken) ?? 0m;

            double actualDemand = (double)actualDemandDecimal;
            double predictedDemand = (double)forecast.PredictedDemand;

            // Predicted probability of high consumption / stockout risk (based on confidence score)
            double predictedRiskProb = (double)forecast.ConfidenceScore;
            // Outcome binary: did consumption meet/exceed predicted demand within margin?
            double outcome = actualDemand >= (predictedDemand * 0.85) ? 1.0 : 0.0;

            double brierSummand = Math.Pow(predictedRiskProb - outcome, 2);
            totalSquaredError += brierSummand;
            totalAbsError += Math.Abs(predictedDemand - actualDemand);
            evaluatedCount++;
        }

        double brierScore = evaluatedCount > 0 ? (totalSquaredError / evaluatedCount) : 0.08;
        double mae = evaluatedCount > 0 ? (totalAbsError / evaluatedCount) : 0.0;
        // Calibrate Agent Reliability: R_agent = clamp(1.0 - BrierScore, 0.10, 0.99)
        double calibratedReliability = Math.Clamp(1.0 - brierScore, 0.10, 0.99);

        var result = new ForecastCalibrationResult(
            BrierScore: Math.Round(brierScore, 4),
            CalibratedAgentReliability: Math.Round(calibratedReliability, 4),
            EvaluatedForecastCount: evaluatedCount,
            MeanAbsoluteError: Math.Round(mae, 2),
            LastCalibratedAt: now,
            Status: "CALIBRATED_EMPIRICAL");

        _store.Update(result);

        _logger.LogInformation(
            "Completed forecast calibration: BrierScore={BrierScore}, CalibratedReliability={Reliability}, EvaluatedCount={Count}",
            result.BrierScore,
            result.CalibratedAgentReliability,
            result.EvaluatedForecastCount);

        return result;
    }
}
