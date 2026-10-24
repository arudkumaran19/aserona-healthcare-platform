namespace Aserona.UnitTests;

using System;
using System.Threading.Tasks;
using FluentAssertions;
using Aserona.Api.Domain.Entities;
using Aserona.Api.Features.Demand.Models;
using Aserona.Api.Features.Demand.Services;
using Aserona.Api.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

public class ForecastCalibrationTests : IDisposable
{
    private static readonly Guid FacilityId = Guid.Parse("b1000000-0000-0000-0000-000000000002");
    private static readonly Guid MedicineId = Guid.Parse("c1000000-0000-0000-0000-000000000001");

    private readonly AseronaDbContext _db;
    private readonly IForecastCalibrationStore _store;
    private readonly ForecastCalibrationService _service;

    public ForecastCalibrationTests()
    {
        var options = new DbContextOptionsBuilder<AseronaDbContext>()
            .UseInMemoryDatabase($"aserona-calibration-{Guid.NewGuid()}")
            .Options;

        _db = new AseronaDbContext(options);
        _store = new InMemoryForecastCalibrationStore();
        _service = new ForecastCalibrationService(_db, _store, NullLogger<ForecastCalibrationService>.Instance);
    }

    public void Dispose() => _db.Dispose();

    [Fact]
    public async Task CalibrateAsync_WithNoMaturedForecasts_PreservesBaselineReliability()
    {
        var result = await _service.CalibrateAsync();

        result.Status.Should().Be("INSUFFICIENT_HISTORIC_DATA_PRESERVED_BASELINE");
        result.EvaluatedForecastCount.Should().Be(0);
        result.BrierScore.Should().Be(0.08);
        result.CalibratedAgentReliability.Should().Be(0.92);
        result.MeanAbsoluteError.Should().Be(0.0);
    }

    [Fact]
    public async Task CalibrateAsync_WithImmatureForecasts_ExcludesFuturePredictions()
    {
        // Forecast target date is in the future relative to evaluation time
        var futureForecast = new DemandForecast
        {
            Id = Guid.NewGuid(),
            FacilityId = FacilityId,
            MedicineId = MedicineId,
            GeneratedAt = DateTime.UtcNow.AddDays(-2),
            ForecastDate = DateTime.UtcNow.AddDays(10), // Immature
            PredictedDemand = 100,
            ConfidenceScore = 0.85m,
            Method = "HoltWinters",
        };

        _db.DemandForecasts.Add(futureForecast);
        await _db.SaveChangesAsync();

        var result = await _service.CalibrateAsync();

        // Must not evaluate future/immature forecast (prevents future leakage)
        result.EvaluatedForecastCount.Should().Be(0);
        result.Status.Should().Be("INSUFFICIENT_HISTORIC_DATA_PRESERVED_BASELINE");
    }

    [Fact]
    public async Task CalibrateAsync_WithMaturedForecasts_CalculatesCorrectBrierScoreAndMAE()
    {
        var baseDate = DateTime.UtcNow.AddDays(-30);
        var maturedDate = DateTime.UtcNow.AddDays(-15);

        var pastForecast = new DemandForecast
        {
            Id = Guid.NewGuid(),
            FacilityId = FacilityId,
            MedicineId = MedicineId,
            GeneratedAt = baseDate,
            ForecastDate = maturedDate,
            PredictedDemand = 100,
            ConfidenceScore = 0.90m,
            Method = "LinearRegression",
        };

        // Actual consumption observed during the exact prediction window
        var consumption = new ConsumptionRecord
        {
            Id = Guid.NewGuid(),
            FacilityId = FacilityId,
            MedicineId = MedicineId,
            ConsumptionDate = baseDate.AddDays(5),
            QuantityUsed = 95,
        };

        _db.DemandForecasts.Add(pastForecast);
        _db.ConsumptionRecords.Add(consumption);
        await _db.SaveChangesAsync();

        var result = await _service.CalibrateAsync();

        result.Status.Should().Be("CALIBRATED_EMPIRICAL");
        result.EvaluatedForecastCount.Should().Be(1);
        result.MeanAbsoluteError.Should().Be(5.0); // |100 - 95| = 5.0
        // Outcome = 1.0 (95 >= 100 * 0.85). Predicted = 0.90. (0.90 - 1.0)^2 = 0.01.
        result.BrierScore.Should().BeApproximately(0.01, 0.001);
        result.CalibratedAgentReliability.Should().BeApproximately(0.99, 0.001); // 1.0 - 0.01 = 0.99
    }

    [Fact]
    public void Store_UpdatesAndReturnsCurrentCalibration()
    {
        var custom = new ForecastCalibrationResult(
            BrierScore: 0.12,
            CalibratedAgentReliability: 0.88,
            EvaluatedForecastCount: 42,
            MeanAbsoluteError: 8.5,
            LastCalibratedAt: DateTime.UtcNow,
            Status: "CALIBRATED");

        _store.Update(custom);

        var current = _service.GetLatestCalibration();
        current.BrierScore.Should().Be(0.12);
        current.CalibratedAgentReliability.Should().Be(0.88);
        current.EvaluatedForecastCount.Should().Be(42);
        current.Status.Should().Be("CALIBRATED");
    }
}
