using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Aserona.Api.Domain.Enums;
using Aserona.Api.Features.Demand.DTOs;
using Aserona.Api.Features.Demand.Models;
using Aserona.Api.Infrastructure.Persistence;

namespace Aserona.Api.Features.Demand.Services;

public sealed class SafetyStockService : ISafetyStockService
{
    private readonly AseronaDbContext _db;
    private readonly ILogger<SafetyStockService> _logger;

    public SafetyStockService(
        AseronaDbContext db,
        ILogger<SafetyStockService> logger)
    {
        _db = db;
        _logger = logger;
    }

    public async Task<SafetyStockAnalysisDto> AnalyzeSafetyStockAsync(
        Guid facilityId,
        Guid medicineId,
        SafetyStockQueryParameters? parameters = null,
        CancellationToken cancellationToken = default)
    {
        var config = parameters ?? new SafetyStockQueryParameters();
        var now = DateTime.UtcNow;

        var facility = await _db.Facilities
            .AsNoTracking()
            .FirstOrDefaultAsync(f => f.Id == facilityId, cancellationToken);

        if (facility == null)
        {
            throw new KeyNotFoundException($"Facility with ID '{facilityId}' was not found.");
        }

        var medicine = await _db.Medicines
            .AsNoTracking()
            .FirstOrDefaultAsync(m => m.Id == medicineId, cancellationToken);

        if (medicine == null)
        {
            throw new KeyNotFoundException($"Medicine with ID '{medicineId}' was not found.");
        }

        // 1. Fetch consumption records over window
        var windowDays = config.ConsumptionWindowDays > 0 ? config.ConsumptionWindowDays : 90;
        var windowStart = now.AddDays(-windowDays);

        var consumptionRecords = await _db.ConsumptionRecords
            .AsNoTracking()
            .Where(c => c.FacilityId == facilityId && c.MedicineId == medicineId && c.ConsumptionDate >= windowStart)
            .ToListAsync(cancellationToken);

        // Daily series expanding zero-consumption days
        var dailySeries = ForecastService.BuildDailySeries(consumptionRecords, windowDays, now);
        var (avgDemand, stdDevDemand) = CalculateDemandStatistics(dailySeries);

        // 2. Fetch configured or fallback lead time
        var reorderRule = await _db.ReorderRules
            .AsNoTracking()
            .FirstOrDefaultAsync(r => r.FacilityId == facilityId && r.MedicineId == medicineId, cancellationToken);

        var leadTimeDays = reorderRule?.LeadTimeDays > 0 ? reorderRule.LeadTimeDays : 7;

        // 3. Dynamic Safety Stock & Reorder Point Formulas:
        // SS = Z * sqrt(L * sigma_d^2)
        // D_LT = avg_d * L
        // ROP = D_LT + SS
        var zFactor = config.ServiceLevelZ > 0 ? config.ServiceLevelZ : 1.65m;
        var serviceLevelPct = zFactor switch
        {
            >= 2.33m => 99.0m,
            >= 1.96m => 97.5m,
            >= 1.65m => 95.0m,
            >= 1.28m => 90.0m,
            _ => 85.0m
        };

        var sigmaLT = (decimal)Math.Sqrt((double)leadTimeDays) * stdDevDemand;
        var safetyStockUnits = (int)Math.Ceiling(zFactor * sigmaLT);
        var demandDuringLeadTime = (int)Math.Ceiling(avgDemand * leadTimeDays);
        var recommendedRop = demandDuringLeadTime + safetyStockUnits;

        // 4. Current Inventory Balance (Quarantined is strictly separated and excluded from Available)
        var balance = await _db.InventoryBalances
            .AsNoTracking()
            .FirstOrDefaultAsync(b => b.FacilityId == facilityId && b.MedicineId == medicineId, cancellationToken);

        var onHand = balance?.QuantityOnHand ?? 0;
        var reserved = balance?.QuantityReserved ?? 0;
        var quarantined = balance?.QuantityQuarantined ?? 0;

        // Check if any batches are marked quarantined in MedicineBatches
        var batchQuarantined = await _db.MedicineBatches
            .AsNoTracking()
            .Where(b => b.FacilityId == facilityId && b.MedicineId == medicineId && b.IsQuarantined)
            .SumAsync(b => (int?)b.QuantityOnHand, cancellationToken) ?? 0;

        var effectiveQuarantined = Math.Max(quarantined, batchQuarantined);
        var availableStock = Math.Max(0, onHand - reserved - effectiveQuarantined);

        // 5. Expected incoming stock from Approved POs and Active incoming Transfers
        var openPoIds = await _db.PurchaseOrders
            .AsNoTracking()
            .Where(po => po.FacilityId == facilityId && po.Status == PurchaseOrderStatus.Approved)
            .Select(po => po.Id)
            .ToListAsync(cancellationToken);

        var incomingPo = openPoIds.Count > 0
            ? await _db.PurchaseOrderItems
                .AsNoTracking()
                .Where(poi => poi.MedicineId == medicineId && openPoIds.Contains(poi.PurchaseOrderId))
                .SumAsync(poi => (int?)poi.RequestedQuantity, cancellationToken) ?? 0
            : 0;

        var incomingTransfers = await _db.TransferItems
            .AsNoTracking()
            .Include(ti => ti.TransferRequest)
            .Where(ti => ti.MedicineId == medicineId &&
                          ti.TransferRequest.DestinationFacilityId == facilityId &&
                          (ti.TransferRequest.Status == TransferStatus.Approved ||
                           ti.TransferRequest.Status == TransferStatus.Reserved ||
                           ti.TransferRequest.Status == TransferStatus.Dispatched))
            .SumAsync(ti => (int?)ti.RequestedQuantity, cancellationToken) ?? 0;

        var totalIncoming = incomingPo + incomingTransfers;

        // 6. Days of stock remaining & projected stockout date
        decimal daysRemaining = avgDemand > 0
            ? Math.Round((decimal)availableStock / avgDemand, 1)
            : (availableStock > 0 ? 999.0m : 0.0m);

        DateTime? projectedStockout = null;
        if (avgDemand > 0 && daysRemaining < 365)
        {
            projectedStockout = now.AddDays((double)daysRemaining);
        }

        // 7. Replenishment logic
        var replenishmentRequired = (availableStock + totalIncoming) <= recommendedRop;

        string recommendedAction;
        if (!replenishmentRequired)
        {
            recommendedAction = "SUFFICIENT";
        }
        else
        {
            // Check if other facilities have surplus (> 2 * recommendedRop)
            var hasSurplusElsewhere = await _db.InventoryBalances
                .AsNoTracking()
                .AnyAsync(b => b.MedicineId == medicineId &&
                               b.FacilityId != facilityId &&
                               (b.QuantityOnHand - b.QuantityReserved) > (recommendedRop * 2), cancellationToken);

            recommendedAction = hasSurplusElsewhere ? "REDISTRIBUTE" : "REORDER_SUPPLIER";
        }

        var confidenceScore = dailySeries.Count(d => d > 0) >= 10 ? 0.90m : 0.70m;
        var methodology = $"Parametric normal safety stock: SS = {zFactor:F2} * sqrt({leadTimeDays}d) * {stdDevDemand:F2} sigma_d = {safetyStockUnits} units. Lead time demand D_LT = {avgDemand:F2}/day * {leadTimeDays}d = {demandDuringLeadTime} units. ROP = {recommendedRop} units.";

        return new SafetyStockAnalysisDto(
            FacilityId: facility.Id,
            FacilityName: facility.Name,
            MedicineId: medicine.Id,
            MedicineCode: medicine.Code,
            MedicineName: medicine.Name,
            CurrentOnHand: onHand,
            CurrentReserved: reserved,
            CurrentQuarantined: effectiveQuarantined,
            AvailableStock: availableStock,
            AverageDailyDemand: Math.Round(avgDemand, 2),
            DemandStdDev: Math.Round(stdDevDemand, 2),
            LeadTimeDays: leadTimeDays,
            ServiceLevelFactor: zFactor,
            ServiceLevelPercentage: serviceLevelPct,
            SafetyStockUnits: safetyStockUnits,
            DemandDuringLeadTime: demandDuringLeadTime,
            RecommendedReorderPoint: recommendedRop,
            ExpectedIncomingUnits: totalIncoming,
            DaysOfStockRemaining: daysRemaining,
            ProjectedStockoutDateUtc: projectedStockout,
            ReplenishmentRequired: replenishmentRequired,
            RecommendedAction: recommendedAction,
            CalculationMethodology: methodology,
            ConfidenceScore: confidenceScore,
            GeneratedAtUtc: now);
    }

    public static (decimal Mean, decimal StdDev) CalculateDemandStatistics(IReadOnlyList<decimal> dailySeries)
    {
        if (dailySeries.Count == 0)
        {
            return (0m, 0m);
        }

        var mean = dailySeries.Average();
        if (dailySeries.Count == 1)
        {
            return (mean, 0m);
        }

        var sumSquaredDiffs = dailySeries.Sum(val => (double)((val - mean) * (val - mean)));
        var variance = sumSquaredDiffs / (dailySeries.Count - 1);
        var stdDev = (decimal)Math.Sqrt(variance);

        return (mean, stdDev);
    }
}
