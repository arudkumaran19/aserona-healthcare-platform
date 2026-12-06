using System;
using System.Collections.Generic;
using Aserona.Api.Features.SupplyIntelligence.Models;

namespace Aserona.Api.Features.SupplyIntelligence.DTOs;

// Workflow A: Cold Chain
public sealed record ProcessColdChainTelemetryRequest(
    Guid FacilityId,
    Guid MedicineId,
    Guid? MedicineBatchId,
    string SensorId,
    string StorageZone,
    decimal RecordedTemperature,
    decimal MinThreshold = 2.0m,
    decimal MaxThreshold = 8.0m,
    decimal DurationMinutes = 15.0m,
    string? Notes = null
);

public sealed record ColdChainIncidentResponse(
    Guid IncidentId,
    Guid FacilityId,
    Guid MedicineId,
    Guid? MedicineBatchId,
    string StorageZone,
    decimal RecordedTemperature,
    bool IsExcursion,
    ColdChainIncidentStatus Status,
    string AssessmentSummary,
    decimal MktCelsius,
    bool QuarantineRecommended,
    DateTime DetectedAtUtc
);

public sealed record ResolveColdChainDispositionRequest(
    IncidentDispositionAction DispositionAction,
    string DispositionNotes
);

// Workflow B: Recall Containment
public sealed record IngestRecallNoticeRequest(
    string RecallNoticeId,
    string RegulatoryAuthority,
    string RecallClass,
    string Gtin,
    string BatchNumber,
    Guid MedicineId,
    string Reason
);

public sealed record RecallImpactAssessmentResponse(
    string RecallNoticeId,
    string Gtin,
    string BatchNumber,
    int TotalUnitsIdentified,
    int AffectedFacilitiesCount,
    List<FacilityStockImpactDto> FacilityImpacts
);

public sealed record FacilityStockImpactDto(
    Guid FacilityId,
    string FacilityName,
    int QuantityOnHand,
    bool IsAlreadyQuarantined
);

public sealed record ExecuteRecallContainmentRequest(
    string RecallNoticeId,
    string Gtin,
    string BatchNumber,
    Guid MedicineId,
    string Reason
);

public sealed record RecallContainmentResponse(
    Guid RecallRecordId,
    string RecallNoticeId,
    string BatchNumber,
    int TotalUnitsQuarantined,
    int FacilitiesContainedCount,
    bool IsContainmentComplete,
    RecallContainmentStatus Status,
    string ReverseLogisticsPlanId,
    DateTime ContainedAtUtc
);

public sealed record AcknowledgeRecallRequest(
    Guid FacilityId,
    string? LocalStorageLocation,
    string? AcknowledgementSignature
);

// Workflow C: Epidemic Surge Prepositioning
public sealed record SimulateSurgePrepositionRequest(
    string SurveillanceSignalId,
    string PathogenOrCondition,
    decimal ProjectedR0,
    int ForecastDays,
    Guid TargetFacilityId,
    Guid MedicineId,
    int ProjectedDailyConsumption
);

public sealed record SurgePrepositionPlanResponse(
    Guid PlanId,
    string PathogenOrCondition,
    decimal ProjectedR0,
    Guid TargetFacilityId,
    Guid MedicineId,
    int ProjectedDemandUnits,
    int CurrentOnHandUnits,
    int BufferDeficitUnits,
    Guid DonorDepotId,
    string DonorDepotName,
    int DonorSurplusAvailable,
    int ProposedTransferQuantity,
    bool IsDonorRetentionSafe
);

public sealed record ExecuteSurgePrepositionRequest(
    Guid PlanId
);

// Workflow D: Supplier Risk & Dual Sourcing
public sealed record EvaluateDualSourcingRequest(
    Guid MedicineId,
    int TotalRequiredQuantity,
    Guid PrimarySupplierId,
    Guid SecondarySupplierId,
    int PrimarySplitPercent = 70,
    decimal UnitPricePrimary = 10.0m,
    decimal UnitPriceSecondary = 10.5m
);

public sealed record DualSourcingPlanResponse(
    Guid PlanId,
    Guid MedicineId,
    int TotalRequiredQuantity,
    Guid PrimarySupplierId,
    int PrimaryAllocatedQuantity,
    decimal PrimarySupplierRiskScore,
    Guid SecondarySupplierId,
    int SecondaryAllocatedQuantity,
    decimal SecondarySupplierRiskScore,
    decimal EstimatedTotalCost,
    bool RequiresDualApproval,
    string RiskMitigationRationale
);

public sealed record ExecuteDualSourcingRequest(
    Guid PlanId,
    Guid? SecondApproverUserId = null
);

public sealed record DualSourcingExecutionResponse(
    Guid PlanId,
    Guid PrimaryPurchaseOrderId,
    Guid SecondaryPurchaseOrderId,
    string Status,
    DateTime ExecutedAtUtc
);

// Workflow E: Formulary Availability
public sealed record FormularyAvailabilityQuery(
    string? GenericName,
    string? AtcCode,
    Guid? MedicineId,
    Guid? FacilityId
);

public sealed record FormularyItemDto(
    Guid MedicineId,
    string MedicineCode,
    string GenericName,
    string BrandName,
    string Strength,
    string DosageForm,
    bool IsInFormulary,
    bool IsControlledSubstance,
    int TotalNetworkStock,
    List<FacilityAvailabilityDto> AvailableAtFacilities,
    List<TherapeuticEquivalentDto> ApprovedEquivalents
);

public sealed record FacilityAvailabilityDto(
    Guid FacilityId,
    string FacilityName,
    int AvailableQuantity
);

public sealed record TherapeuticEquivalentDto(
    Guid MedicineId,
    string GenericName,
    string BrandName,
    string Strength,
    string DosageForm,
    string EquivalenceLevel, // "TherapeuticEquivalent", "ChemicalEquivalent", "Bioequivalent"
    int AvailableQuantity
);

// Workflow F: Sustainable Redistribution
public sealed record EvaluateSustainableRedistributionRequest(
    Guid SourceFacilityId,
    Guid DestinationFacilityId,
    Guid MedicineId,
    int RequestedQuantity,
    decimal RouteDistanceKm
);

public sealed record SustainableRedistributionPlanResponse(
    Guid PlanId,
    Guid SourceFacilityId,
    string SourceFacilityName,
    Guid DestinationFacilityId,
    string DestinationFacilityName,
    Guid MedicineId,
    string MedicineName,
    Guid SelectedBatchId,
    string SelectedBatchNumber,
    DateTime BatchExpiryUtc,
    int QuantityToTransfer,
    decimal SourceRetentionDaysAfterTransfer,
    bool IsDonorRetentionSafe,
    decimal DirectRouteCo2eKg,
    decimal ConsolidatedMilkRunCo2eKg,
    decimal NetEmissionsSavingsCo2eKg,
    string RecommendedRouteMode
);

public sealed record ExecuteSustainableTransferRequest(
    Guid PlanId
);

// Lifecycle Transition Request
public sealed record LifecycleTransitionRequest(
    Guid EntityId,
    string EntityType,
    WorkflowLifecycleState TargetState,
    string EvidenceHash,
    string Justification,
    List<string>? ValidatedConstraints = null
);

public sealed record LifecycleTransitionResponse(
    Guid EntityId,
    string EntityType,
    WorkflowLifecycleState CurrentState,
    bool Success,
    string Message,
    DateTime TransitionedAtUtc
);

