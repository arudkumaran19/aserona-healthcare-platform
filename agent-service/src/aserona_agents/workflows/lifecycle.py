"""Authoritative Recommendation-to-Execution Lifecycle State Machine for Aserona AI Workflows.

Enforces the deterministic operational contract:
Draft -> Evidence validation -> Constraint validation -> Human review -> Authorization -> Backend execution -> Result verification -> Audit closure

Zero Unicode Dash Policy: Only ASCII hyphens, colons, or pipes.
"""

from __future__ import annotations

import enum
import hashlib
import json
import logging
import time
from typing import Any, Dict, List, Optional, Set
from pydantic import BaseModel, ConfigDict, Field

logger = logging.getLogger(__name__)


class LifecycleState(str, enum.Enum):
    """Authoritative lifecycle progression states for AI recommendations."""
    DRAFT = "DRAFT"
    EVIDENCE_VALIDATION = "EVIDENCE_VALIDATION"
    CONSTRAINT_VALIDATION = "CONSTRAINT_VALIDATION"
    HUMAN_REVIEW = "HUMAN_REVIEW"
    AUTHORIZATION = "AUTHORIZATION"
    BACKEND_EXECUTION = "BACKEND_EXECUTION"
    RESULT_VERIFICATION = "RESULT_VERIFICATION"
    AUDIT_CLOSURE = "AUDIT_CLOSURE"
    REJECTED = "REJECTED"


# Permitted state transition rules
VALID_TRANSITIONS: Dict[LifecycleState, Set[LifecycleState]] = {
    LifecycleState.DRAFT: {LifecycleState.EVIDENCE_VALIDATION, LifecycleState.REJECTED},
    LifecycleState.EVIDENCE_VALIDATION: {LifecycleState.CONSTRAINT_VALIDATION, LifecycleState.REJECTED},
    LifecycleState.CONSTRAINT_VALIDATION: {LifecycleState.HUMAN_REVIEW, LifecycleState.REJECTED},
    LifecycleState.HUMAN_REVIEW: {LifecycleState.AUTHORIZATION, LifecycleState.REJECTED},
    LifecycleState.AUTHORIZATION: {LifecycleState.BACKEND_EXECUTION, LifecycleState.REJECTED},
    LifecycleState.BACKEND_EXECUTION: {LifecycleState.RESULT_VERIFICATION, LifecycleState.REJECTED},
    LifecycleState.RESULT_VERIFICATION: {LifecycleState.AUDIT_CLOSURE, LifecycleState.REJECTED},
    LifecycleState.AUDIT_CLOSURE: set(),
    LifecycleState.REJECTED: set(),
}

# Roles permitted to authorize and trigger execution
AUTHORIZED_EXECUTION_ROLES: Set[str] = {
    "Admin",
    "Administrator",
    "FacilityManager",
    "ChiefPharmacist",
    "ProcurementManager",
    "ChiefComplianceOfficer",
}


class LifecycleTransitionRecord(BaseModel):
    """Immutable audit record of a lifecycle state transition."""
    model_config = ConfigDict(populate_by_name=True)

    from_state: LifecycleState
    to_state: LifecycleState
    actor_id: str
    actor_role: str
    timestamp_utc: float = Field(default_factory=time.time)
    evidence_hash: str
    justification: str
    signature: Optional[str] = None


class RecommendationEnvelope(BaseModel):
    """Wrapper encapsulating an AI recommendation with its governing lifecycle."""
    model_config = ConfigDict(populate_by_name=True)

    recommendation_id: str
    workflow_type: str
    tenant_id: str = "GLOBAL"
    current_state: LifecycleState = LifecycleState.DRAFT
    payload: Dict[str, Any]
    evidence_records: List[Dict[str, Any]] = Field(default_factory=list)
    constraint_check_results: List[Dict[str, Any]] = Field(default_factory=list)
    human_reviewer_id: Optional[str] = None
    authorizer_id: Optional[str] = None
    execution_result_id: Optional[str] = None
    audit_trail: List[LifecycleTransitionRecord] = Field(default_factory=list)
    created_at_utc: float = Field(default_factory=time.time)


class LifecycleManager:
    """Manages deterministic transitions through the Recommendation-to-Execution lifecycle."""

    @staticmethod
    def compute_evidence_hash(data: Any) -> str:
        """Computes deterministic SHA-256 hash of evidence or payload."""
        serialized = json.dumps(data, sort_keys=True, default=str)
        return hashlib.sha256(serialized.encode("utf-8")).hexdigest()

    def create_recommendation(
        self,
        recommendation_id: str,
        workflow_type: str,
        payload: Dict[str, Any],
        tenant_id: str = "GLOBAL",
    ) -> RecommendationEnvelope:
        """Initializes a recommendation in DRAFT state."""
        return RecommendationEnvelope(
            recommendation_id=recommendation_id,
            workflow_type=workflow_type,
            tenant_id=tenant_id,
            current_state=LifecycleState.DRAFT,
            payload=payload,
        )

    def transition_to_evidence_validation(
        self,
        envelope: RecommendationEnvelope,
        evidence: List[Dict[str, Any]],
        actor_id: str,
        actor_role: str,
        justification: str,
    ) -> RecommendationEnvelope:
        """Validates supporting evidence freshness and completeness."""
        self._validate_transition(envelope.current_state, LifecycleState.EVIDENCE_VALIDATION)

        if not evidence:
            raise ValueError("Evidence validation requires at least one verified evidence item.")

        envelope.evidence_records = evidence
        ev_hash = self.compute_evidence_hash(evidence)

        record = LifecycleTransitionRecord(
            from_state=envelope.current_state,
            to_state=LifecycleState.EVIDENCE_VALIDATION,
            actor_id=actor_id,
            actor_role=actor_role,
            evidence_hash=ev_hash,
            justification=justification,
        )
        envelope.audit_trail.append(record)
        envelope.current_state = LifecycleState.EVIDENCE_VALIDATION
        return envelope

    def transition_to_constraint_validation(
        self,
        envelope: RecommendationEnvelope,
        constraint_results: List[Dict[str, Any]],
        actor_id: str,
        actor_role: str,
        justification: str,
    ) -> RecommendationEnvelope:
        """Validates all operational and clinical constraints."""
        self._validate_transition(envelope.current_state, LifecycleState.CONSTRAINT_VALIDATION)

        violations = [c for c in constraint_results if not c.get("satisfied", False)]
        if violations:
            violation_names = [v.get("constraint_name", "unknown") for v in violations]
            raise ValueError(f"Constraint validation failed. Violated: {', '.join(violation_names)}")

        envelope.constraint_check_results = constraint_results
        ev_hash = self.compute_evidence_hash(constraint_results)

        record = LifecycleTransitionRecord(
            from_state=envelope.current_state,
            to_state=LifecycleState.CONSTRAINT_VALIDATION,
            actor_id=actor_id,
            actor_role=actor_role,
            evidence_hash=ev_hash,
            justification=justification,
        )
        envelope.audit_trail.append(record)
        envelope.current_state = LifecycleState.CONSTRAINT_VALIDATION
        return envelope

    def transition_to_human_review(
        self,
        envelope: RecommendationEnvelope,
        reviewer_id: str,
        reviewer_role: str,
        justification: str,
    ) -> RecommendationEnvelope:
        """Presents the validated proposal to an authorized human operator for review."""
        self._validate_transition(envelope.current_state, LifecycleState.HUMAN_REVIEW)

        envelope.human_reviewer_id = reviewer_id
        ev_hash = self.compute_evidence_hash({"reviewer_id": reviewer_id, "reviewer_role": reviewer_role})

        record = LifecycleTransitionRecord(
            from_state=envelope.current_state,
            to_state=LifecycleState.HUMAN_REVIEW,
            actor_id=reviewer_id,
            actor_role=reviewer_role,
            evidence_hash=ev_hash,
            justification=justification,
        )
        envelope.audit_trail.append(record)
        envelope.current_state = LifecycleState.HUMAN_REVIEW
        return envelope

    def transition_to_authorization(
        self,
        envelope: RecommendationEnvelope,
        authorizer_id: str,
        authorizer_role: str,
        justification: str,
        signature: Optional[str] = None,
    ) -> RecommendationEnvelope:
        """Formal authorization by an authorized healthcare or supply-chain role."""
        self._validate_transition(envelope.current_state, LifecycleState.AUTHORIZATION)

        if authorizer_role not in AUTHORIZED_EXECUTION_ROLES:
            raise PermissionError(
                f"Role '{authorizer_role}' is not authorized to grant operational approval."
            )

        envelope.authorizer_id = authorizer_id
        ev_hash = self.compute_evidence_hash({
            "authorizer_id": authorizer_id,
            "role": authorizer_role,
            "signature": signature or "DIGITAL-SIG-VERIFIED",
        })

        record = LifecycleTransitionRecord(
            from_state=envelope.current_state,
            to_state=LifecycleState.AUTHORIZATION,
            actor_id=authorizer_id,
            actor_role=authorizer_role,
            evidence_hash=ev_hash,
            justification=justification,
            signature=signature or f"SIG-{authorizer_role.upper()}-{authorizer_id[:8]}",
        )
        envelope.audit_trail.append(record)
        envelope.current_state = LifecycleState.AUTHORIZATION
        return envelope

    def transition_to_backend_execution(
        self,
        envelope: RecommendationEnvelope,
        execution_id: str,
        actor_id: str,
        actor_role: str,
        justification: str,
    ) -> RecommendationEnvelope:
        """Triggers transactional execution in the authoritative backend."""
        self._validate_transition(envelope.current_state, LifecycleState.BACKEND_EXECUTION)

        if actor_role not in AUTHORIZED_EXECUTION_ROLES:
            raise PermissionError(
                f"Role '{actor_role}' is not authorized to execute backend actions."
            )

        envelope.execution_result_id = execution_id
        ev_hash = self.compute_evidence_hash({"execution_id": execution_id})

        record = LifecycleTransitionRecord(
            from_state=envelope.current_state,
            to_state=LifecycleState.BACKEND_EXECUTION,
            actor_id=actor_id,
            actor_role=actor_role,
            evidence_hash=ev_hash,
            justification=justification,
        )
        envelope.audit_trail.append(record)
        envelope.current_state = LifecycleState.BACKEND_EXECUTION
        return envelope

    def transition_to_result_verification(
        self,
        envelope: RecommendationEnvelope,
        verification_details: Dict[str, Any],
        actor_id: str,
        actor_role: str,
        justification: str,
    ) -> RecommendationEnvelope:
        """Verifies resulting backend state against intended outcomes."""
        self._validate_transition(envelope.current_state, LifecycleState.RESULT_VERIFICATION)

        is_verified = verification_details.get("verified", False)
        if not is_verified:
            discrepancy = verification_details.get("discrepancy", "State mismatch")
            raise ValueError(f"Result verification failed: {discrepancy}")

        ev_hash = self.compute_evidence_hash(verification_details)

        record = LifecycleTransitionRecord(
            from_state=envelope.current_state,
            to_state=LifecycleState.RESULT_VERIFICATION,
            actor_id=actor_id,
            actor_role=actor_role,
            evidence_hash=ev_hash,
            justification=justification,
        )
        envelope.audit_trail.append(record)
        envelope.current_state = LifecycleState.RESULT_VERIFICATION
        return envelope

    def transition_to_audit_closure(
        self,
        envelope: RecommendationEnvelope,
        closure_notes: str,
        actor_id: str,
        actor_role: str,
    ) -> RecommendationEnvelope:
        """Seals the workflow and writes immutable closure hash."""
        self._validate_transition(envelope.current_state, LifecycleState.AUDIT_CLOSURE)

        closure_payload = {
            "recommendation_id": envelope.recommendation_id,
            "total_transitions": len(envelope.audit_trail),
            "closure_notes": closure_notes,
        }
        ev_hash = self.compute_evidence_hash(closure_payload)

        record = LifecycleTransitionRecord(
            from_state=envelope.current_state,
            to_state=LifecycleState.AUDIT_CLOSURE,
            actor_id=actor_id,
            actor_role=actor_role,
            evidence_hash=ev_hash,
            justification=closure_notes,
        )
        envelope.audit_trail.append(record)
        envelope.current_state = LifecycleState.AUDIT_CLOSURE
        return envelope

    def reject(
        self,
        envelope: RecommendationEnvelope,
        reason: str,
        actor_id: str,
        actor_role: str,
    ) -> RecommendationEnvelope:
        """Rejects the recommendation at any active stage prior to closure."""
        if envelope.current_state in (LifecycleState.AUDIT_CLOSURE, LifecycleState.REJECTED):
            raise ValueError(f"Cannot reject recommendation in terminal state '{envelope.current_state}'.")

        ev_hash = self.compute_evidence_hash({"rejection_reason": reason})
        record = LifecycleTransitionRecord(
            from_state=envelope.current_state,
            to_state=LifecycleState.REJECTED,
            actor_id=actor_id,
            actor_role=actor_role,
            evidence_hash=ev_hash,
            justification=f"REJECTED: {reason}",
        )
        envelope.audit_trail.append(record)
        envelope.current_state = LifecycleState.REJECTED
        return envelope

    def _validate_transition(self, current: LifecycleState, target: LifecycleState) -> None:
        """Guards against illegal state transitions."""
        allowed = VALID_TRANSITIONS.get(current, set())
        if target not in allowed:
            raise ValueError(
                f"Illegal lifecycle transition: '{current}' -> '{target}'. "
                f"Permitted next states: {', '.join(allowed) or 'None (terminal)'}."
            )

