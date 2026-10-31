"""Dialectic Multi-Agent Consensus & Conflict Arbitration Node (Phase 10).

When concurrent specialists produce conflicting recommendations (e.g. Redistribution 
proposes transferring units from a facility that Shortage predicts will soon need them, 
or Procurement proposes a bulk PO exceeding budget), this arbitration node detects 
the operational dialectic, computes network equilibrium, and synthesizes a Pareto-optimal compromise.
"""

from __future__ import annotations

from enum import Enum
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class ConflictType(str, Enum):
    DONOR_DEPLETION_RISK = "DONOR_DEPLETION_RISK"
    BUDGET_CAP_EXCEEDED = "BUDGET_CAP_EXCEEDED"
    EXPIRY_TIMING_MISMATCH = "EXPIRY_TIMING_MISMATCH"
    LEAD_TIME_DEFICIT_GAP = "LEAD_TIME_DEFICIT_GAP"


class SpecialistProposal(BaseModel):
    """Proposal emitted by a specialist agent."""
    specialist_name: str
    recommended_action: str
    proposed_units: int
    lead_time_hours: float
    financial_cost_lkr: float
    donor_facility_id: Optional[str] = None
    supplier_id: Optional[str] = None
    confidence_score: float = Field(..., ge=0.0, le=1.0)
    details: Dict[str, Any] = Field(default_factory=dict)


class ConsensusResolution(BaseModel):
    """Synthesized consensus plan resolving multi-agent conflicts."""
    has_conflict: bool
    conflict_type: Optional[ConflictType] = None
    participating_specialists: List[str]
    synthesized_strategy: str
    allocated_redistribution_units: int = 0
    allocated_procurement_units: int = 0
    arbitration_rationale: str
    consensus_confidence: float = Field(..., ge=0.0, le=1.0)
    unified_plan: Dict[str, Any] = Field(default_factory=dict)


class ConsensusArbitrationNode:
    """Arbitrates conflicts between specialist proposals to form a unified platform action."""

    def arbitrate(
        self,
        proposals: List[SpecialistProposal],
        target_deficit_units: int,
        donor_available_surplus: int = 0,
        budget_limit_lkr: float = 1000000.0,
    ) -> ConsensusResolution:
        if not proposals:
            return ConsensusResolution(
                has_conflict=False,
                participating_specialists=[],
                synthesized_strategy="NO_PROPOSALS",
                arbitration_rationale="No specialist proposals provided to arbitration node.",
                consensus_confidence=0.0,
            )

        specialist_names = [p.specialist_name for p in proposals]

        redist_proposal = next((p for p in proposals if "redistrib" in p.specialist_name.lower() or "logistics" in p.specialist_name.lower()), None)
        procure_proposal = next((p for p in proposals if "procure" in p.specialist_name.lower()), None)

        # Conflict 1: Redistribution proposes more than the donor can safely spare
        if redist_proposal and redist_proposal.proposed_units > donor_available_surplus:
            # Dialectic Compromise: Split into immediate transfer (up to donor surplus) + procurement PO for the rest
            transfer_portion = max(0, donor_available_surplus)
            po_portion = target_deficit_units - transfer_portion

            rationale = (
                f"Consensus Arbitration applied: Donor facility surplus ({donor_available_surplus}) is less than "
                f"requested transfer ({redist_proposal.proposed_units}). Synthesized Dual-Sourced Resolution: "
                f"Redistribute {transfer_portion} units immediately to maintain safety buffer, and draft expedited PO "
                f"for remaining {po_portion} units."
            )

            unified_plan = {
                "strategy": "CombinedDualSourcedResolution",
                "redistribution": {
                    "source_facility": redist_proposal.donor_facility_id,
                    "units": transfer_portion,
                    "lead_time_hours": redist_proposal.lead_time_hours,
                },
                "procurement": {
                    "supplier_id": procure_proposal.supplier_id if procure_proposal else "SPMC",
                    "units": po_portion,
                    "lead_time_hours": procure_proposal.lead_time_hours if procure_proposal else 48.0,
                },
                "requires_dual_approval": True,
            }

            return ConsensusResolution(
                has_conflict=True,
                conflict_type=ConflictType.DONOR_DEPLETION_RISK,
                participating_specialists=specialist_names,
                synthesized_strategy="COMBINED_DUAL_SOURCED",
                allocated_redistribution_units=transfer_portion,
                allocated_procurement_units=po_portion,
                arbitration_rationale=rationale,
                consensus_confidence=0.92,
                unified_plan=unified_plan,
            )

        # Conflict 2: Total cost exceeds budget limit
        total_cost = sum(p.financial_cost_lkr for p in proposals)
        if total_cost > budget_limit_lkr:
            # Scale down or prioritize highest confidence proposal
            best_proposal = max(proposals, key=lambda p: p.confidence_score)
            return ConsensusResolution(
                has_conflict=True,
                conflict_type=ConflictType.BUDGET_CAP_EXCEEDED,
                participating_specialists=specialist_names,
                synthesized_strategy=best_proposal.recommended_action,
                arbitration_rationale=(
                    f"Total proposal cost (LKR {total_cost:,.0f}) exceeds approved budget cap of LKR {budget_limit_lkr:,.0f}. "
                    f"Selected highest confidence strategy from {best_proposal.specialist_name}."
                ),
                consensus_confidence=best_proposal.confidence_score,
                unified_plan={"selected_proposal": best_proposal.model_dump()},
            )

        # No conflict: Pure consensus among specialists
        top_proposal = max(proposals, key=lambda p: p.confidence_score)
        return ConsensusResolution(
            has_conflict=False,
            participating_specialists=specialist_names,
            synthesized_strategy=top_proposal.recommended_action,
            allocated_redistribution_units=redist_proposal.proposed_units if redist_proposal else 0,
            allocated_procurement_units=procure_proposal.proposed_units if procure_proposal else 0,
            arbitration_rationale=f"Full multi-specialist consensus achieved on {top_proposal.recommended_action}.",
            consensus_confidence=top_proposal.confidence_score,
            unified_plan={"uncontested_plan": top_proposal.model_dump()},
        )

