namespace Aserona.Api.Features.Proactive.Services;

using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Aserona.Api.Domain.Entities;
using Aserona.Api.Domain.Enums;
using Aserona.Api.Features.Notifications.Services;
using Aserona.Api.Features.Proactive.DTOs;
using Aserona.Api.Infrastructure.Persistence;

public class ProactiveSweepService : IProactiveSweepService
{
    private readonly AseronaDbContext _db;
    private readonly INotificationService _notificationService;
    private readonly ILogger<ProactiveSweepService> _logger;

    public ProactiveSweepService(
        AseronaDbContext db,
        INotificationService notificationService,
        ILogger<ProactiveSweepService> logger)
    {
        _db = db;
        _notificationService = notificationService;
        _logger = logger;
    }

    public async Task<SweepSummaryDto> RunAutonomousSweepAsync(CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;
        int evaluated = 0;
        int newRisks = 0;
        int recommendationsCount = 0;

        _logger.LogInformation("Beginning autonomous proactive operational sweep at {TimestampUtc}...", now);

        // 1. Inventory & Stockout Sweep
        var reorderRules = await _db.ReorderRules
            .AsNoTracking()
            .ToDictionaryAsync(r => (r.FacilityId, r.MedicineId), r => r.ReorderPoint, cancellationToken);

        var allBalances = await _db.InventoryBalances
            .Include(b => b.Medicine)
            .Include(b => b.Facility)
            .ToListAsync(cancellationToken);

        evaluated += allBalances.Count();

        foreach (var balance in allBalances)
        {
            var usable = balance.AvailableQuantity;
            var threshold = reorderRules.TryGetValue((balance.FacilityId, balance.MedicineId), out var rPoint) ? rPoint : 50;

            if (usable <= threshold)
            {
                var isStockout = usable <= 0;
                var severity = isStockout ? "Critical" : "High";
                var fp = $"INV:{balance.FacilityId}:{balance.MedicineId}";

                var existing = await _db.OperationalRisks
                    .FirstOrDefaultAsync(r => r.DeduplicationFingerprint == fp && r.Status != "Resolved" && r.Status != "Dismissed", cancellationToken);

                if (existing == null)
                {
                    var risk = new OperationalRisk
                    {
                        FacilityId = balance.FacilityId,
                        RiskCategory = "InventoryRisk",
                        Severity = severity,
                        Status = "Detected",
                        Title = isStockout
                            ? $"CRITICAL STOCKOUT: {balance.Medicine?.Name ?? "Medicine"} at {balance.Facility?.Name ?? "Facility"}"
                            : $"Low Stock Alert: {balance.Medicine?.Name ?? "Medicine"} below safety threshold",
                        Evidence = $"Usable stock: {usable} units (On-hand: {balance.QuantityOnHand}, Reserved: {balance.QuantityReserved}, Quarantined: {balance.QuantityQuarantined}). Minimum safety threshold: {threshold} units.",
                        DetectionMethod = "AutonomousInventoryBalanceSweep",
                        ConfidenceScore = 1.0,
                        RecommendedAction = "Redistribute stock from regional donor facilities or expedite purchase order.",
                        RelatedEntityId = balance.MedicineId.ToString(),
                        RelatedEntityType = "Medicine",
                        DeduplicationFingerprint = fp,
                        DetectedAtUtc = now
                    };

                    _db.OperationalRisks.Add(risk);
                    await _db.SaveChangesAsync(cancellationToken);
                    newRisks++;

                    var rec = new ProactiveRecommendation
                    {
                        RiskId = risk.Id,
                        FacilityId = balance.FacilityId,
                        RecommendedActionType = "RedistributeStock",
                        Explanation = $"Facility has {usable} units remaining against threshold {threshold}. Immediate inter-hospital redistribution or supplier replenishment recommended.",
                        SupportingDataJson = JsonSerializer.Serialize(new { balance.MedicineId, balance.FacilityId, usable, MinimumStockThreshold = threshold }),
                        PotentialImpact = "Prevents clinical disruption and stockout stock rationing.",
                        RequiredRole = "FacilityManager",
                        Status = "AwaitingReview"
                    };

                    _db.ProactiveRecommendations.Add(rec);
                    recommendationsCount++;

                    await _notificationService.CreateNotificationAsync(
                        title: risk.Title,
                        message: risk.Evidence,
                        severity: severity == "Critical" ? "HIGH" : "MEDIUM",
                        facilityId: balance.FacilityId,
                        role: "FacilityManager",
                        cancellationToken: cancellationToken);
                }
                else
                {
                    existing.DetectedAtUtc = now;
                }
            }
        }

        // 2. Expiry Risk Sweep (batches expiring within 60 days)
        var nearExpiryThreshold = now.AddDays(60);
        var criticalExpiryThreshold = now.AddDays(30);

        var nearExpiryBatches = await _db.MedicineBatches
            .Include(b => b.Medicine)
            .Include(b => b.Facility)
            .Where(b => !b.IsQuarantined && b.ExpiryDateUtc > now && b.ExpiryDateUtc <= nearExpiryThreshold && b.QuantityOnHand > 0)
            .ToListAsync(cancellationToken);

        evaluated += nearExpiryBatches.Count();

        foreach (var batch in nearExpiryBatches)
        {
            var daysRemaining = (batch.ExpiryDateUtc - now).TotalDays;
            var isCritical = batch.ExpiryDateUtc <= criticalExpiryThreshold;
            var severity = isCritical ? "Critical" : "High";
            var fp = $"EXP:{batch.FacilityId}:{batch.Id}";

            var existing = await _db.OperationalRisks
                .FirstOrDefaultAsync(r => r.DeduplicationFingerprint == fp && r.Status != "Resolved" && r.Status != "Dismissed", cancellationToken);

            if (existing == null)
            {
                var risk = new OperationalRisk
                {
                    FacilityId = batch.FacilityId,
                    RiskCategory = "ExpiryRisk",
                    Severity = severity,
                    Status = "Detected",
                    Title = $"Imminent Expiry: Batch {batch.BatchNumber} ({batch.Medicine?.Name}) expires in {(int)daysRemaining} days",
                    Evidence = $"{batch.QuantityOnHand} units of batch {batch.BatchNumber} at {batch.Facility?.Name} expire on {batch.ExpiryDateUtc:yyyy-MM-dd}. Remaining shelf life: {(int)daysRemaining} days.",
                    DetectionMethod = "AutonomousExpirySweep",
                    ConfidenceScore = 0.98,
                    RecommendedAction = "Initiate proactive Expiry Rescue Redistribution to high-consumption hospital.",
                    RelatedEntityId = batch.Id.ToString(),
                    RelatedEntityType = "MedicineBatch",
                    DeduplicationFingerprint = fp,
                    DetectedAtUtc = now
                };

                _db.OperationalRisks.Add(risk);
                await _db.SaveChangesAsync(cancellationToken);
                newRisks++;

                var rec = new ProactiveRecommendation
                {
                    RiskId = risk.Id,
                    FacilityId = batch.FacilityId,
                    RecommendedActionType = "RedistributeStock",
                    Explanation = $"Proactive redistribution avoids expiry wastage of {batch.QuantityOnHand} units by transferring to a higher-velocity facility.",
                    SupportingDataJson = JsonSerializer.Serialize(new { batch.Id, batch.BatchNumber, daysRemaining = (int)daysRemaining, batch.QuantityOnHand }),
                    PotentialImpact = $"Rescues {batch.QuantityOnHand} units from expiration write-off.",
                    RequiredRole = "FacilityManager",
                    Status = "AwaitingReview"
                };

                _db.ProactiveRecommendations.Add(rec);
                recommendationsCount++;
            }
        }

        // 3. Cold-Chain Excursion Sweep
        var activeExcursions = await _db.ColdChainObservations
            .Where(o => o.IsExcursion && o.ObservationTimeUtc >= now.AddDays(-3))
            .OrderByDescending(o => o.ObservationTimeUtc)
            .Take(20)
            .ToListAsync(cancellationToken);

        evaluated += activeExcursions.Count();

        foreach (var exc in activeExcursions)
        {
            var fp = $"COLD:{exc.FacilityId}:{exc.MedicineBatchId ?? Guid.Empty}:{exc.Id}";
            var existing = await _db.OperationalRisks
                .FirstOrDefaultAsync(r => r.DeduplicationFingerprint == fp && r.Status != "Resolved" && r.Status != "Dismissed", cancellationToken);

            if (existing == null)
            {
                var risk = new OperationalRisk
                {
                    FacilityId = exc.FacilityId,
                    RiskCategory = "ColdChainRisk",
                    Severity = "Critical",
                    Status = "Detected",
                    Title = $"Temperature Excursion in {exc.StorageZone} ({exc.RecordedTemperature:F1}°C)",
                    Evidence = $"Temperature reading of {exc.RecordedTemperature:F1}°C breached safe threshold [{exc.MinThreshold:F1}°C - {exc.MaxThreshold:F1}°C] on {exc.ObservationTimeUtc:yyyy-MM-dd HH:mm} UTC. Telemetry source: {exc.TelemetrySource}.",
                    DetectionMethod = "AutonomousColdChainSensorSweep",
                    ConfidenceScore = 0.99,
                    RecommendedAction = "Inspect cooling unit, isolate affected batch under quarantine, and audit integrity.",
                    RelatedEntityId = exc.MedicineBatchId?.ToString() ?? exc.Id.ToString(),
                    RelatedEntityType = "ColdChainObservation",
                    DeduplicationFingerprint = fp,
                    DetectedAtUtc = now
                };

                _db.OperationalRisks.Add(risk);
                await _db.SaveChangesAsync(cancellationToken);
                newRisks++;

                var rec = new ProactiveRecommendation
                {
                    RiskId = risk.Id,
                    FacilityId = exc.FacilityId,
                    RecommendedActionType = "InvestigateColdChain",
                    Explanation = "Excursion breach requires physical verification and quarantine disposition decision by Facility Manager or Pharmacist.",
                    SupportingDataJson = JsonSerializer.Serialize(new { exc.Id, exc.RecordedTemperature, exc.MinThreshold, exc.MaxThreshold, exc.StorageZone }),
                    PotentialImpact = "Prevents administration of compromised temperature-sensitive pharmaceuticals.",
                    RequiredRole = "FacilityManager",
                    Status = "AwaitingReview"
                };

                _db.ProactiveRecommendations.Add(rec);
                recommendationsCount++;
            }
        }

        await _db.SaveChangesAsync(cancellationToken);

        var activeTotal = await _db.OperationalRisks.CountAsync(r => r.Status != "Resolved" && r.Status != "Dismissed", cancellationToken);
        var criticalTotal = await _db.OperationalRisks.CountAsync(r => (r.Status != "Resolved" && r.Status != "Dismissed") && r.Severity == "Critical", cancellationToken);
        var highTotal = await _db.OperationalRisks.CountAsync(r => (r.Status != "Resolved" && r.Status != "Dismissed") && r.Severity == "High", cancellationToken);

        _logger.LogInformation("Sweep complete. Evaluated: {Evaluated}, New Risks: {NewRisks}, Total Active: {ActiveTotal}", evaluated, newRisks, activeTotal);

        return new SweepSummaryDto(
            TotalRisksEvaluated: evaluated,
            NewRisksDetected: newRisks,
            ActiveRisksCount: activeTotal,
            CriticalCount: criticalTotal,
            HighCount: highTotal,
            RecommendationsGenerated: recommendationsCount,
            SweepCompletedAtUtc: now
        );
    }

    public async Task<List<OperationalRiskDto>> GetActiveRisksAsync(
        Guid? facilityId = null,
        string? severity = null,
        string? category = null,
        CancellationToken cancellationToken = default)
    {
        var query = _db.OperationalRisks
            .Where(r => r.Status != "Resolved" && r.Status != "Dismissed");

        if (facilityId.HasValue)
            query = query.Where(r => r.FacilityId == facilityId);

        if (!string.IsNullOrWhiteSpace(severity))
            query = query.Where(r => r.Severity == severity);

        if (!string.IsNullOrWhiteSpace(category))
            query = query.Where(r => r.RiskCategory == category);

        var risks = await query
            .OrderByDescending(r => r.Severity == "Critical")
            .ThenByDescending(r => r.Severity == "High")
            .ThenByDescending(r => r.DetectedAtUtc)
            .Take(100)
            .ToListAsync(cancellationToken);

        var riskIds = risks.Select(r => r.Id).ToList();
        var recs = await _db.ProactiveRecommendations
            .Where(rc => riskIds.Contains(rc.RiskId))
            .ToListAsync(cancellationToken);

        var facilityIds = risks.Where(r => r.FacilityId.HasValue).Select(r => r.FacilityId!.Value).Distinct().ToList();
        var facilities = await _db.Facilities
            .Where(f => facilityIds.Contains(f.Id))
            .ToDictionaryAsync(f => f.Id, f => f.Name, cancellationToken);

        return risks.Select(r => new OperationalRiskDto(
            r.Id,
            r.FacilityId,
            r.FacilityId.HasValue && facilities.TryGetValue(r.FacilityId.Value, out var fname) ? fname : "All Facilities",
            r.RiskCategory,
            r.Severity,
            r.Status,
            r.Title,
            r.Evidence,
            r.DetectionMethod,
            r.ConfidenceScore,
            r.RecommendedAction,
            r.RelatedEntityId,
            r.RelatedEntityType,
            r.DetectedAtUtc,
            r.ResolvedAtUtc,
            r.ResolutionNotes,
            recs.Where(rc => rc.RiskId == r.Id).Select(rc => new ProactiveRecommendationDto(
                rc.Id,
                rc.RiskId,
                rc.FacilityId,
                rc.RecommendedActionType,
                rc.Explanation,
                rc.SupportingDataJson,
                rc.PotentialImpact,
                rc.RequiredRole,
                rc.Status,
                rc.CreatedAtUtc
            )).ToList()
        )).ToList();
    }

    public async Task<OperationalRiskDto?> GetRiskByIdAsync(Guid riskId, CancellationToken cancellationToken = default)
    {
        var r = await _db.OperationalRisks.FirstOrDefaultAsync(x => x.Id == riskId, cancellationToken);
        if (r == null) return null;

        var recs = await _db.ProactiveRecommendations
            .Where(rc => rc.RiskId == r.Id)
            .ToListAsync(cancellationToken);

        string fname = "All Facilities";
        if (r.FacilityId.HasValue)
        {
            var fac = await _db.Facilities.FirstOrDefaultAsync(f => f.Id == r.FacilityId.Value, cancellationToken);
            if (fac != null) fname = fac.Name;
        }

        return new OperationalRiskDto(
            r.Id,
            r.FacilityId,
            fname,
            r.RiskCategory,
            r.Severity,
            r.Status,
            r.Title,
            r.Evidence,
            r.DetectionMethod,
            r.ConfidenceScore,
            r.RecommendedAction,
            r.RelatedEntityId,
            r.RelatedEntityType,
            r.DetectedAtUtc,
            r.ResolvedAtUtc,
            r.ResolutionNotes,
            recs.Select(rc => new ProactiveRecommendationDto(
                rc.Id,
                rc.RiskId,
                rc.FacilityId,
                rc.RecommendedActionType,
                rc.Explanation,
                rc.SupportingDataJson,
                rc.PotentialImpact,
                rc.RequiredRole,
                rc.Status,
                rc.CreatedAtUtc
            )).ToList()
        );
    }

    public async Task<bool> UpdateRiskStatusAsync(
        Guid riskId,
        string status,
        string? notes = null,
        CancellationToken cancellationToken = default)
    {
        var risk = await _db.OperationalRisks.FirstOrDefaultAsync(r => r.Id == riskId, cancellationToken);
        if (risk == null) return false;

        risk.Status = status;
        if (status == "Resolved" || status == "Dismissed")
        {
            risk.ResolvedAtUtc = DateTime.UtcNow;
            risk.ResolutionNotes = notes;
        }

        await _db.SaveChangesAsync(cancellationToken);
        return true;
    }
}
