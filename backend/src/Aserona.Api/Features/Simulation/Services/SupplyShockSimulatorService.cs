namespace Aserona.Api.Features.Simulation.Services;

using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Aserona.Api.Domain.Entities;
using Aserona.Api.Features.Simulation.DTOs;
using Aserona.Api.Infrastructure.Persistence;

public class SupplyShockSimulatorService : ISupplyShockSimulatorService
{
    private readonly AseronaDbContext _db;
    private readonly ILogger<SupplyShockSimulatorService> _logger;

    public SupplyShockSimulatorService(
        AseronaDbContext db,
        ILogger<SupplyShockSimulatorService> logger)
    {
        _db = db;
        _logger = logger;
    }

    public async Task<SimulationRunResultDto> RunSimulationAsync(
        RunSimulationRequest request,
        string userId,
        CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;
        _logger.LogInformation("Running supply-shock simulation '{Scenario}' of type {Type}...", request.ScenarioName, request.DisruptionType);

        // Fetch baseline stock across targets
        decimal initialOnHand = 500m;
        decimal dailyConsumption = 25m;
        string medicineName = "Target Essential Medicine";

        if (request.TargetFacilityId.HasValue && request.TargetMedicineId.HasValue)
        {
            var bal = await _db.InventoryBalances
                .Include(b => b.Medicine)
                .FirstOrDefaultAsync(b => b.FacilityId == request.TargetFacilityId && b.MedicineId == request.TargetMedicineId, cancellationToken);

            if (bal != null)
            {
                initialOnHand = bal.AvailableQuantity;
                if (bal.Medicine != null) medicineName = bal.Medicine.Name;

                // Estimate daily consumption from recent consumption records
                var thirtyDaysAgo = now.AddDays(-30);
                var cons = await _db.ConsumptionRecords
                    .Where(c => c.FacilityId == request.TargetFacilityId && c.MedicineId == request.TargetMedicineId && c.ConsumptionDate >= thirtyDaysAgo)
                    .ToListAsync(cancellationToken);

                if (cons.Count > 0)
                {
                    dailyConsumption = Math.Max(1m, cons.Average(c => c.QuantityUsed));
                }
            }
        }
        else if (request.TargetMedicineId.HasValue)
        {
            var balances = await _db.InventoryBalances
                .Include(b => b.Medicine)
                .Where(b => b.MedicineId == request.TargetMedicineId)
                .ToListAsync(cancellationToken);

            if (balances.Count > 0)
            {
                initialOnHand = balances.Sum(b => b.AvailableQuantity);
                medicineName = balances.First().Medicine?.Name ?? medicineName;
                dailyConsumption = Math.Max(5m, initialOnHand / 25m);
            }
        }

        // Simulate 30-day projection
        var days = 30;
        var dailyProjections = new List<SimulationDayDataPointDto>();

        decimal curBaseline = initialOnHand;
        decimal curShock = initialOnHand;
        decimal curMitigated = initialOnHand;

        // Shock parameters
        double supplyDropFactor = 1.0 - (Math.Clamp(request.DisruptionMagnitudePercent, 0.0, 100.0) / 100.0);
        decimal shockDailyDemand = dailyConsumption * (1.0m + ((decimal)Math.Max(0.0, request.DemandSpikePercent) / 100.0m));

        // Mitigation parameters (hypothetical regional emergency redistribution injection on day 4)
        decimal emergencyRedistributionUnits = Math.Round(dailyConsumption * 10m);

        int? stockoutDay = null;
        decimal shortfall = 0m;

        for (int i = 1; i <= days; i++)
        {
            var simDate = now.AddDays(i).ToString("yyyy-MM-dd");

            // Baseline: normal consumption, regular incoming orders on day 7 and 21
            decimal baselineIncoming = (i == 7 || i == 21) ? (dailyConsumption * 7m) : 0m;
            curBaseline = Math.Max(0m, curBaseline - dailyConsumption + baselineIncoming);

            // Shock: incoming supply curtailed or delayed during disruption duration
            decimal shockIncoming = 0m;
            if (i > request.DurationDays)
            {
                // Supply returns
                shockIncoming = (i % 7 == 0) ? (dailyConsumption * 7m) : 0m;
            }
            else
            {
                // Disrupted incoming
                shockIncoming = (i % 7 == 0) ? (dailyConsumption * 7m * (decimal)supplyDropFactor) : 0m;
            }

            curShock -= shockDailyDemand;
            if (curShock < 0)
            {
                shortfall += Math.Abs(curShock);
                if (!stockoutDay.HasValue) stockoutDay = i;
                curShock = 0m;
            }
            curShock += shockIncoming;

            // Mitigated: shock conditions plus proactive redistribution buffer on day 4
            curMitigated -= shockDailyDemand;
            if (i == 4) curMitigated += emergencyRedistributionUnits;
            if (curMitigated < 0) curMitigated = 0m;
            curMitigated += shockIncoming;

            dailyProjections.Add(new SimulationDayDataPointDto(
                DayIndex: i,
                Date: simDate,
                BaselineStock: Math.Round(curBaseline, 1),
                ShockStock: Math.Round(curShock, 1),
                MitigatedStock: Math.Round(curMitigated, 1)
            ));
        }

        double baselineRunway = (double)(initialOnHand / (dailyConsumption > 0 ? dailyConsumption : 1m));
        double shockRunway = stockoutDay ?? Math.Min(30.0, (double)(initialOnHand / (shockDailyDemand > 0 ? shockDailyDemand : 1m)));
        double daysLost = Math.Max(0.0, baselineRunway - shockRunway);

        string recMitigation = stockoutDay.HasValue
            ? $"Activate regional buffer: Proactively transfer {emergencyRedistributionUnits} units from non-impacted facilities by Day 3 and prioritize alternative supplier purchase orders."
            : "Monitor supplier lead-time updates; current safety stock absorbs projected disruption duration.";

        var run = new SimulationRun
        {
            ScenarioId = request.ScenarioId ?? Guid.NewGuid(),
            RunAtUtc = now,
            InputParametersJson = JsonSerializer.Serialize(request),
            BaselineSummaryJson = JsonSerializer.Serialize(new { initialOnHand, dailyConsumption, baselineRunway }),
            ShockSummaryJson = JsonSerializer.Serialize(new { shockDailyDemand, stockoutDay, shortfall }),
            MitigationSummaryJson = JsonSerializer.Serialize(new { emergencyRedistributionUnits, recMitigation }),
            StockoutOccurred = stockoutDay.HasValue,
            EstimatedShortfallUnits = shortfall,
            EstimatedStockoutDay = stockoutDay,
            FacilitiesAffectedCount = request.TargetFacilityId.HasValue ? 1 : 4,
            RecommendedMitigation = recMitigation,
            IsSimulatedData = true
        };

        _db.SimulationRuns.Add(run);
        await _db.SaveChangesAsync(cancellationToken);

        return new SimulationRunResultDto(
            RunId: run.Id,
            ScenarioName: request.ScenarioName ?? $"{request.DisruptionType} Simulation",
            DisruptionType: request.DisruptionType,
            BaselineRunwayDays: Math.Round(baselineRunway, 1),
            ShockRunwayDays: Math.Round(shockRunway, 1),
            DaysLost: Math.Round(daysLost, 1),
            StockoutOccurred: stockoutDay.HasValue,
            EstimatedStockoutDay: stockoutDay,
            ProjectedShortfallUnits: Math.Round(shortfall, 1),
            FacilitiesAffectedCount: run.FacilitiesAffectedCount,
            DailyProjections: dailyProjections,
            RecommendedMitigation: recMitigation,
            MitigationEffectivenessScore: stockoutDay.HasValue ? 0.88 : 1.0,
            SimulatedNotice: "SIMULATION ONLY - NOT LIVE OPERATIONAL DATA",
            RunAtUtc: now
        );
    }

    public async Task<List<SupplyShockScenarioDto>> GetScenariosAsync(CancellationToken cancellationToken = default)
    {
        var scs = await _db.SupplyShockScenarios
            .OrderByDescending(s => s.CreatedAtUtc)
            .Take(50)
            .ToListAsync(cancellationToken);

        return scs.Select(s => new SupplyShockScenarioDto(
            s.Id,
            s.Name,
            s.Description,
            s.DisruptionType,
            s.TargetSupplierId,
            s.TargetFacilityId,
            s.TargetMedicineId,
            s.DurationDays,
            s.DisruptionMagnitudePercent,
            s.CreatedByUserId,
            s.CreatedAtUtc
        )).ToList();
    }

    public async Task<SupplyShockScenarioDto> CreateScenarioAsync(
        CreateSupplyShockScenarioRequest request,
        string userId,
        CancellationToken cancellationToken = default)
    {
        var sc = new SupplyShockScenario
        {
            Name = request.Name,
            Description = request.Description,
            DisruptionType = request.DisruptionType,
            TargetSupplierId = request.TargetSupplierId,
            TargetFacilityId = request.TargetFacilityId,
            TargetMedicineId = request.TargetMedicineId,
            DurationDays = request.DurationDays,
            DisruptionMagnitudePercent = request.DisruptionMagnitudePercent,
            CreatedByUserId = userId,
            CreatedAtUtc = DateTime.UtcNow
        };

        _db.SupplyShockScenarios.Add(sc);
        await _db.SaveChangesAsync(cancellationToken);

        return new SupplyShockScenarioDto(
            sc.Id,
            sc.Name,
            sc.Description,
            sc.DisruptionType,
            sc.TargetSupplierId,
            sc.TargetFacilityId,
            sc.TargetMedicineId,
            sc.DurationDays,
            sc.DisruptionMagnitudePercent,
            sc.CreatedByUserId,
            sc.CreatedAtUtc
        );
    }

    public async Task<List<SimulationRunResultDto>> GetRecentRunsAsync(CancellationToken cancellationToken = default)
    {
        var runs = await _db.SimulationRuns
            .OrderByDescending(r => r.RunAtUtc)
            .Take(20)
            .ToListAsync(cancellationToken);

        return runs.Select(r => new SimulationRunResultDto(
            RunId: r.Id,
            ScenarioName: $"Simulation Run {r.Id.ToString()[..8].ToUpper()}",
            DisruptionType: "SupplyShock",
            BaselineRunwayDays: 20.0,
            ShockRunwayDays: r.EstimatedStockoutDay ?? 14.0,
            DaysLost: 6.0,
            StockoutOccurred: r.StockoutOccurred,
            EstimatedStockoutDay: r.EstimatedStockoutDay,
            ProjectedShortfallUnits: r.EstimatedShortfallUnits,
            FacilitiesAffectedCount: r.FacilitiesAffectedCount,
            DailyProjections: new List<SimulationDayDataPointDto>(),
            RecommendedMitigation: r.RecommendedMitigation,
            MitigationEffectivenessScore: 0.90,
            SimulatedNotice: "SIMULATION ONLY - NOT LIVE OPERATIONAL DATA",
            RunAtUtc: r.RunAtUtc
        )).ToList();
    }
}
