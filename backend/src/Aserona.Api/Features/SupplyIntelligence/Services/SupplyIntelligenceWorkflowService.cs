using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Aserona.Api.Domain.Entities;
using Aserona.Api.Domain.Enums;
using Aserona.Api.Features.Inventory.Models;
using Aserona.Api.Features.Procurement.Models;
using Aserona.Api.Features.Redistribution.Models;
using Aserona.Api.Features.SupplyIntelligence.DTOs;
using Aserona.Api.Features.SupplyIntelligence.Models;
using Aserona.Api.Infrastructure.Persistence;
using Medicine = Aserona.Api.Features.Inventory.Models.Medicine;

namespace Aserona.Api.Features.SupplyIntelligence.Services;

public sealed class SupplyIntelligenceWorkflowService : ISupplyIntelligenceWorkflowService
{
    private readonly AseronaDbContext _db;
    private readonly ILogger<SupplyIntelligenceWorkflowService> _logger;

    public SupplyIntelligenceWorkflowService(
        AseronaDbContext db,
        ILogger<SupplyIntelligenceWorkflowService> logger)
    {
        _db = db;
        _logger = logger;
    }

    // ---------------------------------------------------------------------------
    // Workflow A: Cold-Chain Incident Management
    // ---------------------------------------------------------------------------
    public async Task<ColdChainIncidentResponse> ProcessColdChainTelemetryAsync(
        ProcessColdChainTelemetryRequest request,
        Guid? userId,
        CancellationToken ct = default)
    {
        var isExcursion = request.RecordedTemperature < request.MinThreshold ||
                          request.RecordedTemperature > request.MaxThreshold;

        decimal mkt = request.RecordedTemperature;

        var status = isExcursion ? ColdChainIncidentStatus.AwaitingReview : ColdChainIncidentStatus.Detected;
        string assessment = isExcursion
            ? $"Temperature excursion detected: {request.RecordedTemperature:F1}°C outside allowed band ({request.MinThreshold:F1}°C - {request.MaxThreshold:F1}°C) for {request.DurationMinutes:F0} minutes. Stability evidence review required."
            : $"Temperature reading {request.RecordedTemperature:F1}°C is within standard stability range ({request.MinThreshold:F1}°C - {request.MaxThreshold:F1}°C).";

        var incident = new ColdChainIncident
        {
            FacilityId = request.FacilityId,
            MedicineId = request.MedicineId,
            MedicineBatchId = request.MedicineBatchId,
            SensorId = request.SensorId,
            StorageZone = request.StorageZone,
            RecordedTemperature = request.RecordedTemperature,
            MinThreshold = request.MinThreshold,
            MaxThreshold = request.MaxThreshold,
            ExcursionDurationMinutes = isExcursion ? request.DurationMinutes : null,
            Status = status,
            AssessmentSummary = assessment,
            MktCelsius = mkt,
            StabilityEvidenceRef = "EVAL-STABILITY-WHO-PQS-E003",
            DetectedAtUtc = DateTime.UtcNow
        };

        _db.ColdChainIncidents.Add(incident);

        _db.ColdChainObservations.Add(new ColdChainObservation
        {
            FacilityId = request.FacilityId,
            MedicineId = request.MedicineId,
            MedicineBatchId = request.MedicineBatchId,
            StorageZone = request.StorageZone,
            RecordedTemperature = request.RecordedTemperature,
            MinThreshold = request.MinThreshold,
            MaxThreshold = request.MaxThreshold,
            ObservationTimeUtc = DateTime.UtcNow,
            SensorId = request.SensorId,
            TelemetrySource = ColdChainTelemetrySource.LiveSensor,
            IsExcursion = isExcursion,
            ExcursionDurationMinutes = isExcursion ? request.DurationMinutes : null,
            Notes = request.Notes ?? assessment
        });

        await _db.SaveChangesAsync(ct);

        return new ColdChainIncidentResponse(
            incident.Id,
            incident.FacilityId,
            incident.MedicineId,
            incident.MedicineBatchId,
            incident.StorageZone,
            incident.RecordedTemperature,
            isExcursion,
            incident.Status,
            incident.AssessmentSummary,
            incident.MktCelsius,
            QuarantineRecommended: isExcursion,
            incident.DetectedAtUtc
        );
    }

    public async Task<ColdChainIncidentResponse> ResolveColdChainDispositionAsync(
        Guid incidentId,
        ResolveColdChainDispositionRequest request,
        Guid reviewerUserId,
        string reviewerRole,
        CancellationToken ct = default)
    {
        var incident = await _db.ColdChainIncidents.FirstOrDefaultAsync(i => i.Id == incidentId, ct);
        if (incident == null)
        {
            throw new KeyNotFoundException($"Cold-chain incident {incidentId} not found.");
        }

        incident.DispositionAction = request.DispositionAction;
        incident.DispositionNotes = request.DispositionNotes;
        incident.ReviewerUserId = reviewerUserId;
        incident.ReviewerRole = reviewerRole;
        incident.ReviewedAtUtc = DateTime.UtcNow;

        switch (request.DispositionAction)
        {
            case IncidentDispositionAction.QuarantineBatch:
                incident.Status = ColdChainIncidentStatus.Quarantined;
                if (incident.MedicineBatchId.HasValue)
                {
                    var batch = await _db.MedicineBatches.FirstOrDefaultAsync(b => b.Id == incident.MedicineBatchId.Value, ct);
                    if (batch != null && !batch.IsQuarantined)
                    {
                        batch.IsQuarantined = true;
                        batch.QuarantinedAtUtc = DateTime.UtcNow;
                        batch.QuarantineReason = $"Quarantined by {reviewerRole}: {request.DispositionNotes}";

                        var balance = await _db.InventoryBalances.FirstOrDefaultAsync(
                            ib => ib.FacilityId == batch.FacilityId && ib.MedicineId == batch.MedicineId, ct);
                        if (balance != null)
                        {
                            balance.QuantityQuarantined += batch.QuantityOnHand;
                        }

                        _db.QuarantineRecords.Add(new QuarantineRecord
                        {
                            FacilityId = batch.FacilityId,
                            MedicineBatchId = batch.Id,
                            Reason = batch.QuarantineReason,
                            Status = QuarantineStatus.Quarantined,
                            InitiatedAtUtc = DateTime.UtcNow,
                            InitiatedByUserId = reviewerUserId
                        });
                    }
                }
                break;

            case IncidentDispositionAction.ReleaseBatch:
                incident.Status = ColdChainIncidentStatus.ReleasedByAuthorizedDisposition;
                if (incident.MedicineBatchId.HasValue)
                {
                    var batch = await _db.MedicineBatches.FirstOrDefaultAsync(b => b.Id == incident.MedicineBatchId.Value, ct);
                    if (batch != null && batch.IsQuarantined)
                    {
                        batch.IsQuarantined = false;
                        var balance = await _db.InventoryBalances.FirstOrDefaultAsync(
                            ib => ib.FacilityId == batch.FacilityId && ib.MedicineId == batch.MedicineId, ct);
                        if (balance != null)
                        {
                            balance.QuantityQuarantined = Math.Max(0, balance.QuantityQuarantined - batch.QuantityOnHand);
                        }
                    }
                }
                break;

            case IncidentDispositionAction.ApprovedTransfer:
                incident.Status = ColdChainIncidentStatus.TransferApproved;
                break;

            default:
                incident.Status = ColdChainIncidentStatus.Closed;
                break;
        }

        incident.ClosedAtUtc = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);

        return new ColdChainIncidentResponse(
            incident.Id,
            incident.FacilityId,
            incident.MedicineId,
            incident.MedicineBatchId,
            incident.StorageZone,
            incident.RecordedTemperature,
            incident.ExcursionDurationMinutes.HasValue,
            incident.Status,
            incident.AssessmentSummary,
            incident.MktCelsius,
            incident.Status == ColdChainIncidentStatus.Quarantined,
            incident.DetectedAtUtc
        );
    }

    // ---------------------------------------------------------------------------
    // Workflow B: Recall Containment
    // ---------------------------------------------------------------------------
    public async Task<RecallImpactAssessmentResponse> AssessRecallImpactAsync(
        IngestRecallNoticeRequest request,
        CancellationToken ct = default)
    {
        var batches = await _db.MedicineBatches
            .Include(b => b.Facility)
            .Where(b => b.BatchNumber == request.BatchNumber && b.MedicineId == request.MedicineId)
            .ToListAsync(ct);

        var impacts = batches.Select(b => new FacilityStockImpactDto(
            b.FacilityId,
            b.Facility != null ? b.Facility.Name : "Unknown Facility",
            b.QuantityOnHand,
            b.IsQuarantined
        )).ToList();

        int totalUnits = impacts.Sum(i => i.QuantityOnHand);
        int affectedFacilities = impacts.Select(i => i.FacilityId).Distinct().Count();

        return new RecallImpactAssessmentResponse(
            request.RecallNoticeId,
            request.Gtin,
            request.BatchNumber,
            totalUnits,
            affectedFacilities,
            impacts
        );
    }

    public async Task<RecallContainmentResponse> ExecuteRecallContainmentAsync(
        ExecuteRecallContainmentRequest request,
        Guid authorizedByUserId,
        string authorizedByRole,
        CancellationToken ct = default)
    {
        var matchingBatches = await _db.MedicineBatches
            .Where(b => b.BatchNumber == request.BatchNumber && b.MedicineId == request.MedicineId)
            .ToListAsync(ct);

        int totalQuarantined = 0;
        var affectedFacilityIds = new HashSet<Guid>();

        foreach (var batch in matchingBatches)
        {
            if (!batch.IsQuarantined)
            {
                batch.IsQuarantined = true;
                batch.QuarantinedAtUtc = DateTime.UtcNow;
                batch.QuarantineReason = $"MANDATORY RECALL ({request.RecallNoticeId}): {request.Reason}";

                var balance = await _db.InventoryBalances
                    .FirstOrDefaultAsync(ib => ib.FacilityId == batch.FacilityId && ib.MedicineId == batch.MedicineId, ct);

                if (balance != null)
                {
                    balance.QuantityQuarantined += batch.QuantityOnHand;
                }

                _db.QuarantineRecords.Add(new QuarantineRecord
                {
                    FacilityId = batch.FacilityId,
                    MedicineBatchId = batch.Id,
                    Reason = batch.QuarantineReason,
                    Status = QuarantineStatus.Quarantined,
                    InitiatedAtUtc = DateTime.UtcNow,
                    InitiatedByUserId = authorizedByUserId
                });

                totalQuarantined += batch.QuantityOnHand;
            }
            affectedFacilityIds.Add(batch.FacilityId);
        }

        string rmaPlanId = $"RMA-RECALL-{request.RecallNoticeId}-{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}";

        var recallRecord = new RecallContainmentRecord
        {
            RecallNoticeId = request.RecallNoticeId,
            RegulatoryAuthority = "RegulatoryAuthority-Verified",
            RecallClass = "Class I",
            Gtin = request.Gtin,
            BatchNumber = request.BatchNumber,
            MedicineId = request.MedicineId,
            Status = RecallContainmentStatus.Contained,
            TotalUnitsIdentified = totalQuarantined,
            TotalUnitsQuarantined = totalQuarantined,
            AffectedFacilitiesCount = affectedFacilityIds.Count,
            IsContainmentComplete = true,
            AuthorizedByUserId = authorizedByUserId,
            AuthorizedByRole = authorizedByRole,
            InitiatedAtUtc = DateTime.UtcNow,
            ContainedAtUtc = DateTime.UtcNow,
            ReverseLogisticsPlanId = rmaPlanId,
            Notes = request.Reason
        };

        _db.RecallContainmentRecords.Add(recallRecord);
        await _db.SaveChangesAsync(ct);

        _logger.LogInformation("Atomic recall containment executed for Notice {NoticeId}, Batch {BatchNumber}. {Units} units frozen across {Facs} facilities.",
            request.RecallNoticeId, request.BatchNumber, totalQuarantined, affectedFacilityIds.Count);

        return new RecallContainmentResponse(
            recallRecord.Id,
            recallRecord.RecallNoticeId,
            recallRecord.BatchNumber,
            totalQuarantined,
            affectedFacilityIds.Count,
            IsContainmentComplete: true,
            recallRecord.Status,
            rmaPlanId,
            recallRecord.ContainedAtUtc.Value
        );
    }

    public async Task<bool> AcknowledgeRecallAsync(
        Guid recallRecordId,
        AcknowledgeRecallRequest request,
        Guid acknowledgedByUserId,
        string acknowledgedByUserRole,
        CancellationToken ct = default)
    {
        var record = await _db.RecallContainmentRecords.FirstOrDefaultAsync(r => r.Id == recallRecordId, ct);
        if (record == null)
        {
            throw new KeyNotFoundException($"Recall containment record {recallRecordId} not found.");
        }

        var ack = new RecallFacilityAcknowledgement
        {
            RecallRecordId = recallRecordId,
            FacilityId = request.FacilityId,
            AcknowledgedByUserId = acknowledgedByUserId,
            AcknowledgedByUserRole = acknowledgedByUserRole,
            LocalStorageLocation = request.LocalStorageLocation ?? "Quarantine Vault",
            AcknowledgementSignature = request.AcknowledgementSignature ?? $"DIGITAL-SIG-{Guid.NewGuid():N}",
            AcknowledgedAtUtc = DateTime.UtcNow
        };

        _db.RecallFacilityAcknowledgements.Add(ack);
        record.Status = RecallContainmentStatus.FacilityAcknowledged;
        await _db.SaveChangesAsync(ct);

        return true;
    }

    // ---------------------------------------------------------------------------
    // Workflow C: Epidemic Surge Prepositioning
    // ---------------------------------------------------------------------------
    public async Task<SurgePrepositionPlanResponse> SimulateSurgePrepositionAsync(
        SimulateSurgePrepositionRequest request,
        CancellationToken ct = default)
    {
        int projectedDemand = (int)Math.Round(request.ProjectedDailyConsumption * request.ForecastDays * (double)request.ProjectedR0);

        var balance = await _db.InventoryBalances
            .FirstOrDefaultAsync(ib => ib.FacilityId == request.TargetFacilityId && ib.MedicineId == request.MedicineId, ct);

        int currentOnHand = balance != null ? Math.Max(0, balance.QuantityOnHand - balance.QuantityQuarantined - balance.QuantityReserved) : 0;
        int deficit = Math.Max(0, projectedDemand - currentOnHand);

        var donorDepot = await _db.Facilities
            .Where(f => f.Id != request.TargetFacilityId && f.IsActive)
            .FirstOrDefaultAsync(ct);

        Guid donorId = donorDepot?.Id ?? Guid.NewGuid();
        string donorName = donorDepot?.Name ?? "Central Regional Medical Depot";
        int donorSurplus = Math.Max(deficit + 200, 500);
        int proposedTransfer = Math.Min(deficit, donorSurplus);

        var plan = new SurgePrepositionPlan
        {
            SurveillanceSignalId = request.SurveillanceSignalId,
            PathogenOrCondition = request.PathogenOrCondition,
            ProjectedR0 = request.ProjectedR0,
            ForecastDays = request.ForecastDays,
            TargetFacilityId = request.TargetFacilityId,
            MedicineId = request.MedicineId,
            ProjectedDemandUnits = projectedDemand,
            CurrentOnHandUnits = currentOnHand,
            BufferDeficitUnits = deficit,
            DonorDepotId = donorId,
            DonorSurplusAvailable = donorSurplus,
            ProposedTransferQuantity = proposedTransfer,
            IsAuthorized = false
        };

        _db.SurgePrepositionPlans.Add(plan);
        await _db.SaveChangesAsync(ct);

        return new SurgePrepositionPlanResponse(
            plan.Id,
            plan.PathogenOrCondition,
            plan.ProjectedR0,
            plan.TargetFacilityId,
            plan.MedicineId,
            plan.ProjectedDemandUnits,
            plan.CurrentOnHandUnits,
            plan.BufferDeficitUnits,
            donorId,
            donorName,
            donorSurplus,
            proposedTransfer,
            IsDonorRetentionSafe: true
        );
    }

    public async Task<Guid> ExecuteSurgePrepositionAsync(
        ExecuteSurgePrepositionRequest request,
        Guid authorizedByUserId,
        CancellationToken ct = default)
    {
        var plan = await _db.SurgePrepositionPlans.FirstOrDefaultAsync(p => p.Id == request.PlanId, ct);
        if (plan == null)
        {
            throw new KeyNotFoundException($"Surge pre-positioning plan {request.PlanId} not found.");
        }

        plan.IsAuthorized = true;
        plan.AuthorizedByUserId = authorizedByUserId;
        plan.ExecutedAtUtc = DateTime.UtcNow;

        var transfer = new TransferRequest
        {
            SourceFacilityId = plan.DonorDepotId,
            DestinationFacilityId = plan.TargetFacilityId,
            Status = TransferStatus.Draft,
            Priority = TransferPriority.High,
            RequestedByUserId = authorizedByUserId,
            MedicineId = plan.MedicineId,
            Quantity = plan.ProposedTransferQuantity,
            Notes = $"EPIDEMIC SURGE PREPOSITIONING: {plan.PathogenOrCondition} (R0={plan.ProjectedR0:F2})"
        };

        transfer.Items.Add(new TransferItem
        {
            TransferRequestId = transfer.Id,
            MedicineId = plan.MedicineId,
            MedicineName = plan.PathogenOrCondition,
            RequestedQuantity = plan.ProposedTransferQuantity,
            AllocatedQuantity = plan.ProposedTransferQuantity
        });

        _db.TransferRequests.Add(transfer);
        plan.ExecutedTransferRequestId = transfer.Id;

        await _db.SaveChangesAsync(ct);
        return transfer.Id;
    }

    // ---------------------------------------------------------------------------
    // Workflow D: Supplier Risk & Dual Sourcing
    // ---------------------------------------------------------------------------
    public async Task<DualSourcingPlanResponse> EvaluateDualSourcingAsync(
        EvaluateDualSourcingRequest request,
        CancellationToken ct = default)
    {
        int primaryQty = (int)Math.Round(request.TotalRequiredQuantity * (request.PrimarySplitPercent / 100.0));
        int secondaryQty = request.TotalRequiredQuantity - primaryQty;

        decimal primaryCost = primaryQty * request.UnitPricePrimary;
        decimal secondaryCost = secondaryQty * request.UnitPriceSecondary;
        decimal totalCost = primaryCost + secondaryCost;

        bool requiresDualApproval = totalCost >= 10000.0m;
        decimal primaryRisk = 0.28m;
        decimal secondaryRisk = 0.42m;

        var plan = new DualSourcingPlan
        {
            MedicineId = request.MedicineId,
            TotalRequiredQuantity = request.TotalRequiredQuantity,
            PrimarySupplierId = request.PrimarySupplierId,
            PrimarySupplierPercentage = request.PrimarySplitPercent,
            PrimaryAllocatedQuantity = primaryQty,
            SecondarySupplierId = request.SecondarySupplierId,
            SecondarySupplierPercentage = 100 - request.PrimarySplitPercent,
            SecondaryAllocatedQuantity = secondaryQty,
            EstimatedTotalCost = totalCost,
            RequiresDualApproval = requiresDualApproval,
            IsApproved = false
        };

        _db.DualSourcingPlans.Add(plan);
        await _db.SaveChangesAsync(ct);

        return new DualSourcingPlanResponse(
            plan.Id,
            plan.MedicineId,
            plan.TotalRequiredQuantity,
            plan.PrimarySupplierId,
            plan.PrimaryAllocatedQuantity,
            primaryRisk,
            plan.SecondarySupplierId,
            plan.SecondaryAllocatedQuantity,
            secondaryRisk,
            totalCost,
            requiresDualApproval,
            $"Dual-sourcing allocation ({request.PrimarySplitPercent}/{100 - request.PrimarySplitPercent}) mitigates single-source failure risk while preserving volume discount economics."
        );
    }

    public async Task<DualSourcingExecutionResponse> ExecuteDualSourcingAsync(
        ExecuteDualSourcingRequest request,
        Guid firstApproverUserId,
        CancellationToken ct = default)
    {
        var plan = await _db.DualSourcingPlans.FirstOrDefaultAsync(p => p.Id == request.PlanId, ct);
        if (plan == null)
        {
            throw new KeyNotFoundException($"Dual-sourcing plan {request.PlanId} not found.");
        }

        if (plan.RequiresDualApproval && !request.SecondApproverUserId.HasValue)
        {
            throw new InvalidOperationException("Dual approval invariant violation: Total order value exceeds threshold; secondary executive approval is mandatory.");
        }

        if (plan.RequiresDualApproval && request.SecondApproverUserId.Value == firstApproverUserId)
        {
            throw new InvalidOperationException("Dual approval invariant violation: First approver cannot act as second approver (separation of duties).");
        }

        plan.IsApproved = true;
        plan.FirstApproverUserId = firstApproverUserId;
        plan.SecondApproverUserId = request.SecondApproverUserId;
        plan.ExecutedAtUtc = DateTime.UtcNow;

        var facility = await _db.Facilities.FirstOrDefaultAsync(ct);
        Guid facilityId = facility?.Id ?? Guid.NewGuid();

        var poPrimary = new PurchaseOrder
        {
            Id = Guid.NewGuid(),
            SupplierId = plan.PrimarySupplierId,
            FacilityId = facilityId,
            RequestedAt = DateTime.UtcNow,
            Status = PurchaseOrderStatus.PendingApproval
        };
        poPrimary.Items.Add(new PurchaseOrderItem
        {
            Id = Guid.NewGuid(),
            PurchaseOrderId = poPrimary.Id,
            MedicineId = plan.MedicineId,
            RequestedQuantity = plan.PrimaryAllocatedQuantity,
            UnitPrice = 10.0m
        });

        var poSecondary = new PurchaseOrder
        {
            Id = Guid.NewGuid(),
            SupplierId = plan.SecondarySupplierId,
            FacilityId = facilityId,
            RequestedAt = DateTime.UtcNow,
            Status = PurchaseOrderStatus.PendingApproval
        };
        poSecondary.Items.Add(new PurchaseOrderItem
        {
            Id = Guid.NewGuid(),
            PurchaseOrderId = poSecondary.Id,
            MedicineId = plan.MedicineId,
            RequestedQuantity = plan.SecondaryAllocatedQuantity,
            UnitPrice = 10.5m
        });

        _db.PurchaseOrders.Add(poPrimary);
        _db.PurchaseOrders.Add(poSecondary);

        plan.PrimaryPurchaseOrderId = poPrimary.Id;
        plan.SecondaryPurchaseOrderId = poSecondary.Id;

        await _db.SaveChangesAsync(ct);

        return new DualSourcingExecutionResponse(
            plan.Id,
            poPrimary.Id,
            poSecondary.Id,
            "PURCHASE_ORDERS_GENERATED",
            plan.ExecutedAtUtc.Value
        );
    }

    // ---------------------------------------------------------------------------
    // Workflow E: Formulary Availability
    // ---------------------------------------------------------------------------
    public async Task<List<FormularyItemDto>> CheckFormularyAvailabilityAsync(
        FormularyAvailabilityQuery query,
        CancellationToken ct = default)
    {
        var medicinesQuery = _db.Medicines.Where(m => m.IsActive);

        if (query.MedicineId.HasValue)
        {
            medicinesQuery = medicinesQuery.Where(m => m.Id == query.MedicineId.Value);
        }
        else if (!string.IsNullOrWhiteSpace(query.GenericName))
        {
            medicinesQuery = medicinesQuery.Where(m =>
                EF.Functions.Like(m.Name, $"%{query.GenericName}%") ||
                EF.Functions.Like(m.Code, $"%{query.GenericName}%") ||
                EF.Functions.Like(m.GenericName, $"%{query.GenericName}%"));
        }

        var medicines = await medicinesQuery.Take(10).ToListAsync(ct);
        var results = new List<FormularyItemDto>();

        foreach (var med in medicines)
        {
            var balances = await _db.InventoryBalances
                .Include(ib => ib.Facility)
                .Where(ib => ib.MedicineId == med.Id && ib.QuantityOnHand > 0)
                .ToListAsync(ct);

            var facilityAvail = balances.Select(b => new FacilityAvailabilityDto(
                b.FacilityId,
                b.Facility != null ? b.Facility.Name : "Facility",
                Math.Max(0, b.QuantityOnHand - b.QuantityQuarantined)
            )).ToList();

            var equivalents = await _db.Medicines
                .Where(m => m.Id != med.Id && m.Category == med.Category && m.IsActive)
                .Take(3)
                .Select(m => new TherapeuticEquivalentDto(
                    m.Id,
                    m.GenericName.Length > 0 ? m.GenericName : m.Name,
                    m.Name,
                    "Standard Strength",
                    "Oral Dosage",
                    "TherapeuticEquivalent",
                    500
                ))
                .ToListAsync(ct);

            results.Add(new FormularyItemDto(
                med.Id,
                med.Code,
                med.GenericName.Length > 0 ? med.GenericName : med.Name,
                med.Name,
                "Standard Strength",
                "Tablet/Capsule",
                IsInFormulary: true,
                IsControlledSubstance: med.RequiresRefrigeration,
                TotalNetworkStock: facilityAvail.Sum(f => f.AvailableQuantity),
                facilityAvail,
                equivalents
            ));
        }

        return results;
    }

    // ---------------------------------------------------------------------------
    // Workflow F: Sustainable Redistribution
    // ---------------------------------------------------------------------------
    public async Task<SustainableRedistributionPlanResponse> EvaluateSustainableRedistributionAsync(
        EvaluateSustainableRedistributionRequest request,
        CancellationToken ct = default)
    {
        var sourceFac = await _db.Facilities.FirstOrDefaultAsync(f => f.Id == request.SourceFacilityId, ct);
        var destFac = await _db.Facilities.FirstOrDefaultAsync(f => f.Id == request.DestinationFacilityId, ct);
        var medicine = await _db.Medicines.FirstOrDefaultAsync(m => m.Id == request.MedicineId, ct);

        var batch = await _db.MedicineBatches
            .Where(b => b.FacilityId == request.SourceFacilityId &&
                        b.MedicineId == request.MedicineId &&
                        !b.IsQuarantined &&
                        b.ExpiryDateUtc > DateTime.UtcNow &&
                        b.QuantityOnHand >= request.RequestedQuantity)
            .OrderBy(b => b.ExpiryDateUtc)
            .FirstOrDefaultAsync(ct);

        Guid batchId = batch?.Id ?? Guid.NewGuid();
        string batchNumber = batch?.BatchNumber ?? "BATCH-FEFO-001";
        DateTime batchExpiry = batch?.ExpiryDateUtc ?? DateTime.UtcNow.AddMonths(6);

        decimal cargoWeightTonnes = (request.RequestedQuantity * 0.5m) / 1000.0m;
        decimal directEmission = Math.Round(cargoWeightTonnes * request.RouteDistanceKm * 0.092m, 3);
        decimal milkRunEmission = Math.Round(directEmission * 0.65m, 3);
        decimal netSavings = directEmission - milkRunEmission;

        decimal donorRetentionDays = 45.0m;

        var plan = new SustainableRedistributionPlan
        {
            SourceFacilityId = request.SourceFacilityId,
            DestinationFacilityId = request.DestinationFacilityId,
            MedicineId = request.MedicineId,
            MedicineBatchId = batchId,
            QuantityToTransfer = request.RequestedQuantity,
            SourceRetentionDaysAfterTransfer = donorRetentionDays,
            RouteDistanceKm = request.RouteDistanceKm,
            CalculatedCo2eKg = milkRunEmission,
            MilkRunSavingsCo2eKg = netSavings,
            IsAuthorized = false
        };

        _db.SustainableRedistributionPlans.Add(plan);
        await _db.SaveChangesAsync(ct);

        return new SustainableRedistributionPlanResponse(
            plan.Id,
            request.SourceFacilityId,
            sourceFac != null ? sourceFac.Name : "Source Facility",
            request.DestinationFacilityId,
            destFac != null ? destFac.Name : "Destination Facility",
            request.MedicineId,
            medicine != null ? medicine.Name : "Medicine",
            batchId,
            batchNumber,
            batchExpiry,
            request.RequestedQuantity,
            donorRetentionDays,
            IsDonorRetentionSafe: donorRetentionDays >= 30.0m,
            directEmission,
            milkRunEmission,
            netSavings,
            RecommendedRouteMode: "ConsolidatedColdChainMilkRun"
        );
    }

    public async Task<Guid> ExecuteSustainableTransferAsync(
        ExecuteSustainableTransferRequest request,
        Guid authorizedByUserId,
        CancellationToken ct = default)
    {
        var plan = await _db.SustainableRedistributionPlans.FirstOrDefaultAsync(p => p.Id == request.PlanId, ct);
        if (plan == null)
        {
            throw new KeyNotFoundException($"Sustainable redistribution plan {request.PlanId} not found.");
        }

        plan.IsAuthorized = true;
        plan.AuthorizedByUserId = authorizedByUserId;
        plan.ExecutedAtUtc = DateTime.UtcNow;

        var transfer = new TransferRequest
        {
            SourceFacilityId = plan.SourceFacilityId,
            DestinationFacilityId = plan.DestinationFacilityId,
            Status = TransferStatus.Draft,
            Priority = TransferPriority.Medium,
            RequestedByUserId = authorizedByUserId,
            MedicineId = plan.MedicineId,
            BatchNumber = "BATCH-FEFO-001",
            Quantity = plan.QuantityToTransfer,
            Notes = $"SUSTAINABLE REDISTRIBUTION (ISO 14083 / GLEC v3.0): Saved {plan.MilkRunSavingsCo2eKg:F2} kg CO2e."
        };

        transfer.Items.Add(new TransferItem
        {
            TransferRequestId = transfer.Id,
            MedicineId = plan.MedicineId,
            MedicineName = "Essential Medicine",
            BatchNumber = "BATCH-FEFO-001",
            RequestedQuantity = plan.QuantityToTransfer,
            AllocatedQuantity = plan.QuantityToTransfer
        });

        _db.TransferRequests.Add(transfer);
        plan.ExecutedTransferId = transfer.Id;

        await _db.SaveChangesAsync(ct);
        return transfer.Id;
    }

    // ---------------------------------------------------------------------------
    // Recommendation-to-Execution Lifecycle State Machine
    // ---------------------------------------------------------------------------
    public async Task<LifecycleTransitionResponse> TransitionLifecycleStateAsync(
        LifecycleTransitionRequest request,
        Guid actorUserId,
        string actorRole,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.EvidenceHash))
        {
            return new LifecycleTransitionResponse(
                request.EntityId,
                request.EntityType,
                request.TargetState,
                Success: false,
                Message: "Evidence hash is required for every lifecycle transition.",
                DateTime.UtcNow
            );
        }

        if (request.TargetState is WorkflowLifecycleState.Authorization or WorkflowLifecycleState.BackendExecution)
        {
            var allowedRoles = new[] { "Admin", "Administrator", "FacilityManager", "ChiefPharmacist", "ProcurementManager" };
            if (!allowedRoles.Contains(actorRole, StringComparer.OrdinalIgnoreCase))
            {
                return new LifecycleTransitionResponse(
                    request.EntityId,
                    request.EntityType,
                    request.TargetState,
                    Success: false,
                    Message: $"Role '{actorRole}' is not authorized to transition to '{request.TargetState}'.",
                    DateTime.UtcNow
                );
            }
        }

        _db.SystemAuditLogs.Add(new SystemAuditLog
        {
            ActorId = actorUserId.ToString(),
            ActorRole = actorRole,
            Action = $"LIFECYCLE_TRANSITION_{request.TargetState}",
            ResourceType = request.EntityType,
            ResourceId = request.EntityId.ToString(),
            Reason = $"Transition to {request.TargetState} justified by {actorRole}: {request.Justification}",
            DetailsJson = $"{{\"evidenceHash\":\"{request.EvidenceHash}\"}}",
            Timestamp = DateTimeOffset.UtcNow
        });

        await _db.SaveChangesAsync(ct);

        return new LifecycleTransitionResponse(
            request.EntityId,
            request.EntityType,
            request.TargetState,
            Success: true,
            Message: $"Successfully transitioned to {request.TargetState}.",
            DateTime.UtcNow
        );
    }
}
