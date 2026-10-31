using System;
using System.Collections.Generic;

namespace Aserona.Api.Features.Compliance.Governance.DTOs;

public sealed record CreatePolicyRequest(
    string ProfileName,
    string JurisdictionCode,
    bool RequiresUnitLevelSerialization,
    bool RequiresDualApprovalForQuarantineRelease,
    bool RequiresDualApprovalForHighValueTransfer,
    decimal HighValueThreshold,
    int AuditRetentionYears,
    bool RequiresEpcisCapture,
    bool RequiresEdiExchange,
    bool RequiresHashChainedAudit,
    bool IsDefault
);

public sealed record PolicyResponse(
    Guid Id,
    string ProfileName,
    string JurisdictionCode,
    bool RequiresUnitLevelSerialization,
    bool RequiresDualApprovalForQuarantineRelease,
    bool RequiresDualApprovalForHighValueTransfer,
    decimal HighValueThreshold,
    int AuditRetentionYears,
    bool RequiresEpcisCapture,
    bool RequiresEdiExchange,
    bool RequiresHashChainedAudit,
    bool IsDefault,
    DateTime EffectiveFromUtc,
    Guid? TenantId
);

public sealed record ComplianceEvaluationRequest(
    string OperationType,
    int SerializedItemCount,
    decimal EstimatedTotalValue,
    string? JurisdictionCode,
    Guid? TenantId,
    bool HasPhysicalScanVerification,
    bool HasDualApproval,
    bool HasEpcisEvent,
    bool HasEdiAsn
);

public sealed record ComplianceEvaluationResponse(
    bool IsAllowed,
    string JurisdictionCode,
    string PolicyProfile,
    List<string> RequiredControls,
    List<string> Violations,
    string Disclaimer
);

public sealed record CapabilityAssessmentItem(
    string RequirementArea,
    string StandardReference,
    string TechnicalCapability,
    string ImplementationStatus, // e.g. "TECHNICAL_CAPABILITY_IMPLEMENTED", "CONFIGURABLE", "OPERATIONAL_PROCESS_REQUIRED"
    string EvidenceSummary
);

public sealed record RegulatoryReadinessReport(
    string FrameworkName,
    string Jurisdiction,
    DateTime EvaluationTimestampUtc,
    int CapabilitiesAssessedCount,
    int CapabilitiesMetCount,
    decimal TechnicalReadinessPercentage,
    List<CapabilityAssessmentItem> DetailedAssessments,
    string Disclaimer
);

