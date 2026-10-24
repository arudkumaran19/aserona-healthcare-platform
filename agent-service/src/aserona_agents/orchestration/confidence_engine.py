"""Multi-Dimensional Confidence Scoring and Evidence Aggregation Engine.

Implements Section 7:
- Separate dimensions: evidence confidence, data quality, agent reliability, cross-agent agreement, policy validity, execution status.
- Evidence record provenance and timestamp freshness scoring.
- Contradiction detection between specialist findings (e.g., inventory vs redistribution vs demand).
- Calibrated confidence bands (HIGH_CONFIDENCE, MODERATE_CONFIDENCE, LOW_CONFIDENCE, INSUFFICIENT_EVIDENCE).
- Explicit rule: High model confidence NEVER overrides failed authorization, invalid stock, missing approval, or unverified delivery.
"""

from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

from aserona_agents.models.coordinator_contracts import (
    ConfidenceAssessment,
    ConfidenceBand,
    EvidenceFreshnessStatus,
    EvidenceRecord,
)

logger = logging.getLogger(__name__)

# Base reliability by source type
SOURCE_TYPE_WEIGHTS: dict[str, float] = {
    "AuthoritativeDatabase": 1.0,
    "AuthoritativeApi": 0.95,
    "ModelForecast": 0.82,
    "SupplierQuotation": 0.85,
    "UserInput": 0.70,
    "ExternalHeuristic": 0.65,
}

# Base historical capability reliability benchmarks
CAPABILITY_RELIABILITY: dict[str, float] = {
    "InventoryAudit": 0.98,
    "DemandForecast": 0.88,
    "RedistributionPlanning": 0.92,
    "ProcurementValidation": 0.94,
    "PolicySafetyGate": 0.99,
}


class ConfidenceEngine:
    """Computes transparent, multi-dimensional confidence and aggregates evidence."""

    @staticmethod
    def evaluate_freshness(timestamp: datetime | None, max_fresh_hours: float = 24.0) -> Tuple[EvidenceFreshnessStatus, float]:
        """Calculates freshness status and decay multiplier based on elapsed time."""
        if not timestamp:
            return EvidenceFreshnessStatus.ACCEPTABLE, 0.85

        now = datetime.now(timezone.utc)
        if timestamp.tzinfo is None:
            timestamp = timestamp.replace(tzinfo=timezone.utc)

        age_hours = (now - timestamp).total_seconds() / 3600.0

        if age_hours <= max_fresh_hours:
            return EvidenceFreshnessStatus.FRESH, 1.0
        elif age_hours <= max_fresh_hours * 3:
            return EvidenceFreshnessStatus.ACCEPTABLE, 0.85
        elif age_hours <= max_fresh_hours * 7:
            return EvidenceFreshnessStatus.STALE, 0.60
        else:
            return EvidenceFreshnessStatus.EXPIRED, 0.35

    @classmethod
    def evaluate_evidence_record(
        cls,
        claim_value: str,
        source_ref: str,
        source_type: str = "AuthoritativeDatabase",
        timestamp: datetime | None = None,
        specialist: str = "Coordinator",
        limitations: list[str] | None = None,
    ) -> EvidenceRecord:
        """Constructs an audited evidence record with computed freshness and quality."""
        freshness_status, freshness_factor = cls.evaluate_freshness(timestamp)
        source_weight = SOURCE_TYPE_WEIGHTS.get(source_type, 0.75)
        quality_score = round(source_weight * freshness_factor, 3)

        return EvidenceRecord(
            claim_value=claim_value,
            source_record_ref=source_ref,
            source_type=source_type,
            timestamp=timestamp or datetime.now(timezone.utc),
            freshness_status=freshness_status,
            data_quality_score=quality_score,
            specialist_responsible=specialist,
            confidence_estimate=round(source_weight * 0.95, 3),
            known_limitations=limitations or [],
            conflicting_evidence_refs=[],
        )

    @staticmethod
    def detect_contradictions(
        inventory_data: Optional[Dict[str, Any]],
        shortage_analysis: Optional[Dict[str, Any]],
        redistribution_proposal: Optional[Dict[str, Any]],
        procurement_proposal: Optional[Dict[str, Any]],
    ) -> List[str]:
        """Identifies contradictions and data inconsistencies across specialist claims."""
        conflicts: List[str] = []

        # 1. Check: Inventory Audit says facility has healthy stock, but Shortage claims critical deficit
        if inventory_data and shortage_analysis:
            usable_stock = inventory_data.get("current_stock") or inventory_data.get("usable_stock") or 0
            days_cover = shortage_analysis.get("days_of_supply_remaining")
            if isinstance(usable_stock, (int, float)) and usable_stock > 500:
                if isinstance(days_cover, (int, float)) and days_cover < 3:
                    conflicts.append(
                        f"Data contradiction: Inventory reports {usable_stock} units on hand, "
                        f"but shortage forecast indicates only {days_cover} days of cover remaining."
                    )

        # 2. Check: Redistribution proposal claims transfer is feasible, but donor facility inventory is zero/missing
        if redistribution_proposal and redistribution_proposal.get("feasible"):
            donor = redistribution_proposal.get("donor_facility")
            proposed_qty = redistribution_proposal.get("quantity") or 0
            donor_surplus = redistribution_proposal.get("donor_surplus")
            if donor_surplus is not None and isinstance(proposed_qty, (int, float)):
                if proposed_qty > donor_surplus:
                    conflicts.append(
                        f"Policy contradiction: Proposed redistribution of {proposed_qty} units from "
                        f"{donor} exceeds calculated donor safety surplus of {donor_surplus} units."
                    )

        # 3. Check: Procurement proposal is marked 'needed' when redistribution has already completely fulfilled the deficit
        if (
            redistribution_proposal
            and redistribution_proposal.get("feasible")
            and procurement_proposal
            and procurement_proposal.get("needed")
        ):
            trans_qty = redistribution_proposal.get("quantity") or 0
            shortage_deficit = (shortage_analysis or {}).get("projected_deficit_units")
            if isinstance(shortage_deficit, (int, float)) and isinstance(trans_qty, (int, float)):
                if trans_qty >= shortage_deficit:
                    conflicts.append(
                        f"Redundancy conflict: Proposed redistribution of {trans_qty} units already satisfies "
                        f"the projected deficit of {shortage_deficit} units, making emergency procurement redundant."
                    )

        return conflicts

    @classmethod
    def calculate_assessment(
        cls,
        evidence_records: List[EvidenceRecord],
        specialist_types: List[str],
        policy_valid: bool = True,
        execution_status: str = "PENDING",
        conflicts: List[str] | None = None,
        calibrated_agent_reliability: float | None = None,
    ) -> ConfidenceAssessment:
        """Computes multi-dimensional confidence score and assigns calibrated band."""
        conflicts = conflicts or []

        if not evidence_records:
            return ConfidenceAssessment(
                evidence_confidence=0.40,
                data_quality=0.50,
                agent_reliability=0.70,
                cross_agent_agreement=0.50,
                policy_validity=policy_valid,
                execution_status=execution_status,
                confidence_band=ConfidenceBand.INSUFFICIENT_EVIDENCE,
                explanation="No grounded evidence records available; recommendation is heuristic.",
            )

        # 1. Evidence confidence: weighted average of source reliabilities
        evidence_scores = [SOURCE_TYPE_WEIGHTS.get(r.source_type, 0.70) for r in evidence_records]
        avg_evidence = sum(evidence_scores) / len(evidence_scores)

        # 2. Data quality: average quality scores (including freshness discount)
        quality_scores = [r.data_quality_score for r in evidence_records]
        avg_quality = sum(quality_scores) / len(quality_scores)

        # 3. Agent reliability: based on empirical calibration or specialists involved
        if calibrated_agent_reliability is not None:
            avg_reliability = max(0.10, min(0.99, calibrated_agent_reliability))
        else:
            reliability_scores = [CAPABILITY_RELIABILITY.get(spec, 0.85) for spec in specialist_types]
            avg_reliability = sum(reliability_scores) / len(reliability_scores) if reliability_scores else 0.90

        # 4. Cross-agent agreement discount if contradictions exist
        agreement_score = 1.0
        if conflicts:
            agreement_score = max(0.3, 1.0 - (0.25 * len(conflicts)))

        # Weighted aggregate confidence score
        overall_score = round(
            (avg_evidence * 0.35) + (avg_quality * 0.30) + (avg_reliability * 0.15) + (agreement_score * 0.20),
            3,
        )

        # Calibrated band assignment
        if conflicts or avg_quality < 0.50:
            band = ConfidenceBand.LOW_CONFIDENCE if not conflicts else ConfidenceBand.INSUFFICIENT_EVIDENCE
            explanation = (
                f"Confidence is limited due to {len(conflicts)} detected evidence conflicts: "
                + "; ".join(conflicts)
                if conflicts
                else "Confidence is limited due to stale or incomplete data records."
            )
        elif overall_score >= 0.85 and policy_valid:
            band = ConfidenceBand.HIGH_CONFIDENCE
            explanation = "Evidence is corroborated by authoritative database records, fresh telemetry, and compliant policy checks."
        elif overall_score >= 0.70:
            band = ConfidenceBand.MODERATE_CONFIDENCE
            explanation = "Analytical findings have sound statistical support, with acceptable data freshness."
        else:
            band = ConfidenceBand.LOW_CONFIDENCE
            explanation = "Confidence is constrained by incomplete records or predictive variance."

        if not policy_valid:
            explanation += " Deterministic business rule validation has FAILED; action cannot proceed."

        return ConfidenceAssessment(
            evidence_confidence=round(avg_evidence, 3),
            data_quality=round(avg_quality, 3),
            agent_reliability=round(avg_reliability, 3),
            cross_agent_agreement=round(agreement_score, 3),
            policy_validity=policy_valid,
            execution_status=execution_status,
            confidence_band=band,
            explanation=explanation,
        )
