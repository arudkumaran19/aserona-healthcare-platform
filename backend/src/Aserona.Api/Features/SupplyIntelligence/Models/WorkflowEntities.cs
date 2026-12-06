using System;
using System.Collections.Generic;

namespace Aserona.Api.Features.SupplyIntelligence.Models;

public sealed class ColdChainIncident
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid FacilityId { get; set; }
    public Guid MedicineId { get; set; }
    public Guid? MedicineBatchId { get; set; }
    public string SensorId { get; set; } = string.Empty;
    public string StorageZone { get; set; } = string.Empty;
    public decimal RecordedTemperature { get; set; }
    public decimal MinThreshold { get; set; } = 2.0m;
    public decimal MaxThreshold { get; set; } = 8.0m;
    public decimal? ExcursionDurationMinutes { get; set; }
    public ColdChainIncidentStatus Status { get; set; } = ColdChainIncidentStatus.Detected;
    public string AssessmentSummary { get; set; } = string.Empty;
    public decimal MktCelsius { get; set; }
    public string StabilityEvidenceRef { get; set; } = string.Empty;
    public IncidentDispositionAction? DispositionAction { get; set; }
    public Guid? ReviewerUserId { get; set; }
    public string? ReviewerRole { get; set; }
    public string? DispositionNotes { get; set; }
    public DateTime DetectedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? ReviewedAtUtc { get; set; }
    public DateTime? ClosedAtUtc { get; set; }
}

public sealed class RecallContainmentRecord
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string RecallNoticeId { get; set; } = string.Empty;
    public string RegulatoryAuthority { get; set; } = string.Empty; // e.g. "FDA", "NMRA", "EMA"
    public string RecallClass { get; set; } = "Class I"; // Class I, Class II, Class III
    public string Gtin { get; set; } = string.Empty;
    public string BatchNumber { get; set; } = string.Empty;
    public Guid MedicineId { get; set; }
    public RecallContainmentStatus Status { get; set; } = RecallContainmentStatus.Initiated;
    public int TotalUnitsIdentified { get; set; }
    public int TotalUnitsQuarantined { get; set; }
    public int AffectedFacilitiesCount { get; set; }
    public bool IsContainmentComplete { get; set; }
    public Guid AuthorizedByUserId { get; set; }
    public string AuthorizedByRole { get; set; } = string.Empty;
    public DateTime InitiatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? ContainedAtUtc { get; set; }
    public DateTime? ClosedAtUtc { get; set; }
    public string? ReverseLogisticsPlanId { get; set; }
    public string Notes { get; set; } = string.Empty;
}

public sealed class RecallFacilityAcknowledgement
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid RecallRecordId { get; set; }
    public Guid FacilityId { get; set; }
    public Guid AcknowledgedByUserId { get; set; }
    public string AcknowledgedByUserRole { get; set; } = string.Empty;
    public int LocalUnitsQuarantined { get; set; }
    public DateTime AcknowledgedAtUtc { get; set; } = DateTime.UtcNow;
    public string LocalStorageLocation { get; set; } = "Quarantine Vault";
    public string? AcknowledgementSignature { get; set; }
}

public sealed class SurgePrepositionPlan
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string SurveillanceSignalId { get; set; } = string.Empty;
    public string PathogenOrCondition { get; set; } = string.Empty;
    public decimal ProjectedR0 { get; set; }
    public int ForecastDays { get; set; }
    public Guid TargetFacilityId { get; set; }
    public Guid MedicineId { get; set; }
    public int ProjectedDemandUnits { get; set; }
    public int CurrentOnHandUnits { get; set; }
    public int BufferDeficitUnits { get; set; }
    public Guid DonorDepotId { get; set; }
    public int DonorSurplusAvailable { get; set; }
    public int ProposedTransferQuantity { get; set; }
    public bool IsAuthorized { get; set; }
    public Guid? AuthorizedByUserId { get; set; }
    public Guid? ExecutedTransferRequestId { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? ExecutedAtUtc { get; set; }
}

public sealed class DualSourcingPlan
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid MedicineId { get; set; }
    public int TotalRequiredQuantity { get; set; }
    public Guid PrimarySupplierId { get; set; }
    public int PrimarySupplierPercentage { get; set; } = 70;
    public int PrimaryAllocatedQuantity { get; set; }
    public Guid SecondarySupplierId { get; set; }
    public int SecondarySupplierPercentage { get; set; } = 30;
    public int SecondaryAllocatedQuantity { get; set; }
    public decimal EstimatedTotalCost { get; set; }
    public bool RequiresDualApproval { get; set; }
    public bool IsApproved { get; set; }
    public Guid? FirstApproverUserId { get; set; }
    public Guid? SecondApproverUserId { get; set; }
    public Guid? PrimaryPurchaseOrderId { get; set; }
    public Guid? SecondaryPurchaseOrderId { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? ExecutedAtUtc { get; set; }
}

public sealed class SustainableRedistributionPlan
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid SourceFacilityId { get; set; }
    public Guid DestinationFacilityId { get; set; }
    public Guid MedicineId { get; set; }
    public Guid MedicineBatchId { get; set; }
    public int QuantityToTransfer { get; set; }
    public decimal SourceRetentionDaysAfterTransfer { get; set; }
    public decimal RouteDistanceKm { get; set; }
    public decimal CalculatedCo2eKg { get; set; } // GLEC v3.0 / ISO 14083
    public decimal MilkRunSavingsCo2eKg { get; set; }
    public bool IsAuthorized { get; set; }
    public Guid? AuthorizedByUserId { get; set; }
    public Guid? ExecutedTransferId { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? ExecutedAtUtc { get; set; }
}

