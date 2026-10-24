"""Enterprise Coordinator Agent Structured Contracts and Domain Models.

Implements Section 12 structured contracts for:
- CoordinatorTask (requester, authoritative facility scope, lifecycle state)
- ExecutionPlanStep & StructuredExecutionPlan (dependency-aware)
- SpecialistInvocation & SpecialistResult
- EvidenceRecord (provenance, data freshness, quality)
- ConfidenceAssessment (multi-dimensional, calibrated bands)
- ProposedAction (immutable action parameters, idempotency key)
- OperationalFulfilmentStatus (distinguishing dispatch vs verified receipt)
- FinalTaskOutcome (facts vs recommendations vs verification)
"""

from __future__ import annotations

from datetime import datetime, timezone
from enum import Enum
from typing import Any, Dict, List, Optional
from uuid import UUID, uuid4
from pydantic import BaseModel, Field, ConfigDict


class TaskRiskLevel(str, Enum):
    """Policy-driven risk grading for operational requests."""
    LOW_READ_ONLY = "LOW_READ_ONLY"
    MODERATE_ANALYTICAL = "MODERATE_ANALYTICAL"
    HIGH_TRANSFER_PROPOSAL = "HIGH_TRANSFER_PROPOSAL"
    CRITICAL_PROCUREMENT_COMMITMENT = "CRITICAL_PROCUREMENT_COMMITMENT"


class SecurityStatus(str, Enum):
    """Outcome of layered security and prompt-injection screening."""
    ALLOW = "ALLOW"
    RESTRICTED_ACCESS = "RESTRICTED_ACCESS"
    REQUIRE_CLARIFICATION = "REQUIRE_CLARIFICATION"
    REQUIRE_HUMAN_REVIEW = "REQUIRE_HUMAN_REVIEW"
    BLOCKED = "BLOCKED"
    ESCALATE = "ESCALATE"


class OperationalIntent(str, Enum):
    """Canonical operational intents for the Aserona Coordinator."""
    INVENTORY_AUDIT = "InventoryAudit"
    CATALOGUE_QUERY = "CatalogueQuery"
    EXPIRY_AUDIT = "ExpiryAudit"
    DEMAND_FORECAST = "DemandForecast"
    SHORTAGE_ANALYSIS = "ShortageAnalysis"
    SHORTAGE_RESOLUTION = "ShortageResolution"
    REDISTRIBUTION_EVALUATION = "RedistributionEvaluation"
    STOCK_REDISTRIBUTION = "StockRedistribution"
    PROCUREMENT_EVALUATION = "ProcurementEvaluation"
    AUTONOMOUS_PROCUREMENT = "AutonomousProcurement"
    COMBINED_RESOLUTION = "CombinedResolution"
    DELIVERY_TRACKING = "DeliveryTracking"
    RECONCILIATION = "Reconciliation"
    CLARIFICATION = "Clarification"
    GREETING = "Greeting"
    OUT_OF_DOMAIN = "OutOfDomain"
    ACCESS_DENIED = "AccessDenied"
    NEITHER = "Neither"


class EvidenceFreshnessStatus(str, Enum):
    """Freshness state of underlying evidence records."""
    FRESH = "FRESH"
    ACCEPTABLE = "ACCEPTABLE"
    STALE = "STALE"
    EXPIRED = "EXPIRED"


class ConfidenceBand(str, Enum):
    """Calibrated confidence bands communicating certainty honestly."""
    HIGH_CONFIDENCE = "HIGH_CONFIDENCE"
    MODERATE_CONFIDENCE = "MODERATE_CONFIDENCE"
    LOW_CONFIDENCE = "LOW_CONFIDENCE"
    INSUFFICIENT_EVIDENCE = "INSUFFICIENT_EVIDENCE"


class OperationalFulfilmentStatus(str, Enum):
    """Explicit operational fulfilment lifecycle distinguishing dispatch from verified receipt."""
    PROPOSED = "PROPOSED"
    AWAITING_APPROVAL = "AWAITING_APPROVAL"
    APPROVED = "APPROVED"
    RESERVED = "RESERVED"
    PICKING = "PICKING"
    READY_FOR_DISPATCH = "READY_FOR_DISPATCH"
    ASSIGNED_TRANSPORTER = "ASSIGNED_TRANSPORTER"
    COLLECTED = "COLLECTED"
    IN_TRANSIT = "IN_TRANSIT"
    DELIVERED_PENDING_VERIFICATION = "DELIVERED_PENDING_VERIFICATION"
    PARTIALLY_RECEIVED = "PARTIALLY_RECEIVED"
    REJECTED = "REJECTED"
    RECONCILIATION_REQUIRED = "RECONCILIATION_REQUIRED"
    COMPLETED_VERIFIED = "COMPLETED_VERIFIED"
    FAILED_OR_CANCELLED = "FAILED_OR_CANCELLED"


# ---------------------------------------------------------------------------
# Evidence & Provenance Models
# ---------------------------------------------------------------------------

class EvidenceRecord(BaseModel):
    """Structured record tracking provenance, timestamps, quality, and conflict markers."""
    model_config = ConfigDict(populate_by_name=True)

    claim_id: str = Field(default_factory=lambda: f"claim-{uuid4().hex[:8]}")
    claim_value: str
    source_record_ref: str
    source_type: str = "AuthoritativeDatabase"  # AuthoritativeDatabase, ModelForecast, SupplierQuotation, UserInput, ExternalAPI
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    freshness_status: EvidenceFreshnessStatus = EvidenceFreshnessStatus.FRESH
    data_quality_score: float = Field(default=1.0, ge=0.0, le=1.0)
    specialist_responsible: str = "Coordinator"
    calculation_method: str = "DatabaseRecord"
    confidence_estimate: float = Field(default=0.95, ge=0.0, le=1.0)
    known_limitations: List[str] = Field(default_factory=list)
    conflicting_evidence_refs: List[str] = Field(default_factory=list)


# ---------------------------------------------------------------------------
# Multi-Dimensional Confidence Assessment
# ---------------------------------------------------------------------------

class ConfidenceAssessment(BaseModel):
    """Transparent multi-dimensional confidence representation.
    
    A high model confidence score must NEVER override failed authorization,
    invalid stock, missing approval, or unverified delivery.
    """
    model_config = ConfigDict(populate_by_name=True)

    evidence_confidence: float = Field(default=0.9, ge=0.0, le=1.0)
    data_quality: float = Field(default=0.95, ge=0.0, le=1.0)
    agent_reliability: float = Field(default=0.9, ge=0.0, le=1.0)
    cross_agent_agreement: float = Field(default=1.0, ge=0.0, le=1.0)
    policy_validity: bool = True
    execution_status: str = "PENDING"
    confidence_band: ConfidenceBand = ConfidenceBand.HIGH_CONFIDENCE
    explanation: str = "Evidence is grounded in authoritative database records with verified data quality."


# ---------------------------------------------------------------------------
# Structured Execution Plan & Steps
# ---------------------------------------------------------------------------

class ExecutionPlanStep(BaseModel):
    """Single step within a dependency-aware coordinator execution plan."""
    model_config = ConfigDict(populate_by_name=True)

    step_id: str = Field(default_factory=lambda: f"step-{uuid4().hex[:6]}")
    step_order: int
    agent_type: str
    capability: str
    description: str
    dependencies: List[str] = Field(default_factory=list)
    required_evidence: List[str] = Field(default_factory=list)
    data_freshness_requirement_hours: float = 24.0
    risk_level: TaskRiskLevel = TaskRiskLevel.LOW_READ_ONLY
    status: str = "PENDING"  # PENDING, RUNNING, COMPLETED, SKIPPED, FAILED
    error_message: Optional[str] = None


class StructuredExecutionPlan(BaseModel):
    """Complete structured plan governing dynamic specialist delegation."""
    model_config = ConfigDict(populate_by_name=True)

    plan_id: str = Field(default_factory=lambda: f"plan-{uuid4().hex[:8]}")
    task_id: str
    user_objective: str
    authorized_scope: List[str] = Field(default_factory=list)
    steps: List[ExecutionPlanStep] = Field(default_factory=list)
    safe_fallback: str = "Degrade to human review if specialist execution fails."
    is_revised: bool = False


# ---------------------------------------------------------------------------
# Specialist Invocation Contracts
# ---------------------------------------------------------------------------

class SpecialistInvocation(BaseModel):
    """Typed invocation payload sent to a specialist agent under least privilege."""
    task_id: str
    invocation_id: str = Field(default_factory=lambda: f"inv-{uuid4().hex[:8]}")
    parent_plan_step_id: str
    agent_type: str
    authorized_facility_ids: List[str] = Field(default_factory=list)
    parameters: Dict[str, Any] = Field(default_factory=dict)
    timeout_seconds: float = 30.0


class SpecialistResult(BaseModel):
    """Typed result contract received from a specialist agent."""
    task_id: str
    invocation_id: str
    agent_type: str
    status: str = "SUCCESS"  # SUCCESS, PARTIAL, FAILED, TIMEOUT
    claims: List[Dict[str, Any]] = Field(default_factory=list)
    evidence_refs: List[EvidenceRecord] = Field(default_factory=list)
    data_quality: float = Field(default=1.0, ge=0.0, le=1.0)
    confidence_assessment: Optional[ConfidenceAssessment] = None
    assumptions: List[str] = Field(default_factory=list)
    limitations: List[str] = Field(default_factory=list)
    conflicts: List[str] = Field(default_factory=list)
    requires_clarification: bool = False
    requires_human_review: bool = False
    errors: List[str] = Field(default_factory=list)


# ---------------------------------------------------------------------------
# Consequential Proposed Action (Human Approval Checkpoint)
# ---------------------------------------------------------------------------

class ProposedAction(BaseModel):
    """Immutable proposal for human review.
    
    If parameters (quantity, facility, supplier) change, this approval is invalidated.
    """
    model_config = ConfigDict(populate_by_name=True)

    action_id: str = Field(default_factory=lambda: f"act-{uuid4().hex[:8]}")
    task_id: str
    action_type: str  # StockTransferApproval, PurchaseOrderApproval, MultiFacilityAuditApproval
    target_entities: Dict[str, str] = Field(default_factory=dict)  # {"medicine": ..., "facility": ...}
    parameters: Dict[str, Any] = Field(default_factory=dict)
    supporting_evidence: List[str] = Field(default_factory=list)
    policy_validation: Dict[str, Any] = Field(default_factory=dict)
    risk_assessment: TaskRiskLevel = TaskRiskLevel.MODERATE_ANALYTICAL
    required_approver_role: str = "FacilityManager"
    proposal_version: int = 1
    idempotency_key: str = Field(default_factory=lambda: f"idem-{uuid4().hex}")
    execution_status: OperationalFulfilmentStatus = OperationalFulfilmentStatus.AWAITING_APPROVAL


# ---------------------------------------------------------------------------
# Coordinator Task & Final Outcome
# ---------------------------------------------------------------------------

class CoordinatorTask(BaseModel):
    """Durable lifecycle representation of a Coordinator task."""
    model_config = ConfigDict(populate_by_name=True)

    task_id: str = Field(default_factory=lambda: f"task-{uuid4().hex[:8]}")
    requester_id: Optional[str] = None
    organization_id: Optional[str] = None
    authorized_facility_ids: List[str] = Field(default_factory=list)
    objective: str
    intent: OperationalIntent = OperationalIntent.SHORTAGE_RESOLUTION
    risk_level: TaskRiskLevel = TaskRiskLevel.LOW_READ_ONLY
    status: str = "INITIALIZED"  # INITIALIZED, RUNNING, AWAITING_APPROVAL, COMPLETED, FAILED
    plan_version: int = 1
    required_capabilities: List[str] = Field(default_factory=list)
    evidence_records: List[EvidenceRecord] = Field(default_factory=list)
    security_status: SecurityStatus = SecurityStatus.ALLOW
    policy_status: str = "PASSED"
    approval_status: str = "NOT_REQUIRED"
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    deadline: Optional[datetime] = None


class FinalTaskOutcome(BaseModel):
    """Comprehensive, structured outcome returned to users and callers.
    
    Clearly distinguishes established facts from predictions, recommendations,
    and verified execution results.
    """
    model_config = ConfigDict(populate_by_name=True)

    task_id: str
    summary: str
    verified_facts: List[str] = Field(default_factory=list)
    recommendations: List[str] = Field(default_factory=list)
    confidence_assessment: ConfidenceAssessment = Field(default_factory=ConfidenceAssessment)
    policy_results: Dict[str, Any] = Field(default_factory=dict)
    approval_status: str = "NOT_REQUIRED"  # NOT_REQUIRED, AWAITING_APPROVAL, APPROVED, REJECTED
    execution_status: OperationalFulfilmentStatus = OperationalFulfilmentStatus.PROPOSED
    verification_status: str = "VERIFIED"  # UNVERIFIED, PENDING_CONFIRMATION, VERIFIED
    unresolved_exceptions: List[str] = Field(default_factory=list)
    next_steps: List[str] = Field(default_factory=list)
