using System;

namespace Aserona.Api.Features.SupplyIntelligence.Models;

/// <summary>
/// Authoritative state machine for the Recommendation-to-Execution Lifecycle.
/// Ensures no AI-generated recommendation touches production state without passing
/// evidence validation, constraint validation, human review, and formal authorization.
/// </summary>
public enum WorkflowLifecycleState
{
    Draft,
    EvidenceValidation,
    ConstraintValidation,
    HumanReview,
    Authorization,
    BackendExecution,
    ResultVerification,
    AuditClosure
}

/// <summary>
/// Statuses for Workflow A: Cold-Chain Incident Management.
/// Invariant: System never automatically destroys stock or unilaterally certifies drug safety.
/// </summary>
public enum ColdChainIncidentStatus
{
    Detected,
    UnderAssessment,
    AwaitingReview,
    Quarantined,
    ReleasedByAuthorizedDisposition,
    TransferApproved,
    Closed
}

/// <summary>
/// Statuses for Workflow B: Recall Containment.
/// Invariant: Backend owns containment transaction atomically across all facilities.
/// </summary>
public enum RecallContainmentStatus
{
    Initiated,
    TraceabilityQueried,
    ImpactIdentified,
    ContainmentRequested,
    Contained,
    FacilityAcknowledged,
    ReverseLogisticsPlanned,
    Closed
}

/// <summary>
/// Disposition decisions made by an authorized healthcare professional (e.g. Chief Pharmacist).
/// </summary>
public enum IncidentDispositionAction
{
    QuarantineBatch,
    ReleaseBatch,
    ApprovedTransfer,
    DiscardSampleForLabTesting
}

