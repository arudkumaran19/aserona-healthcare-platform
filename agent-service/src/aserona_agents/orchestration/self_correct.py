"""Reflexion & Self-Correction Engine for Aserona Agentic AI (Phase 10).

Implements deterministic critique nodes and physical invariant verification:
1. Conservation of mass (donor cannot transfer below mandatory safety stock).
2. Shelf-life vs transit feasibility (transit time must preserve >= 7-day expiry buffer).
3. Cold-chain storage integrity (temperature-sensitive drugs must have active cold-chain).
4. Phase 09 Regulatory & Traceability Invariants (quarantined batches & unauthorized suppliers blocked).
"""

from __future__ import annotations

from enum import Enum
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class ViolationSeverity(str, Enum):
    CRITICAL_BLOCK = "CRITICAL_BLOCK"
    HIGH_WARNING = "HIGH_WARNING"
    ADVISORY = "ADVISORY"


class CritiqueViolation(BaseModel):
    """Specific invariant violation discovered during plan self-critique."""
    rule_name: str = Field(..., description="Name of the physical or regulatory invariant")
    severity: ViolationSeverity = Field(..., description="Impact of violation")
    entity_id: Optional[str] = Field(None, description="Entity involved (e.g. BatchId, FacilityId)")
    message: str = Field(..., description="Detailed description of violation")
    remediation_suggestion: str = Field(..., description="Actionable correction to satisfy invariant")


class CritiqueResult(BaseModel):
    """Result of coordinator self-critique verification."""
    is_valid: bool = Field(..., description="True if no CRITICAL_BLOCK violations exist")
    violations: List[CritiqueViolation] = Field(default_factory=list)
    auto_repaired: bool = Field(False, description="True if plan was modified to satisfy invariants")
    repaired_plan: Optional[Dict[str, Any]] = Field(None, description="Corrected plan after auto-repair")
    critique_summary: str = Field(..., description="Human-readable critique summary")


class PlanVerificationEngine:
    """Verifies operational proposals against strict physical and compliance invariants."""

    MIN_EXPIRY_BUFFER_DAYS = 7.0

    def verify_and_correct_plan(
        self,
        plan: Dict[str, Any],
        facility_context: Optional[Dict[str, Any]] = None,
        medicine_context: Optional[Dict[str, Any]] = None,
    ) -> CritiqueResult:
        """Runs the full invariant checklist on a proposed operational plan."""
        violations: List[CritiqueViolation] = []
        plan_copy = dict(plan)
        auto_repaired = False

        facility_ctx = facility_context or {}
        med_ctx = medicine_context or {}

        # 1. Conservation of Mass & Donor Safety Buffer Check
        # Rule: transfer_quantity <= available_stock - minimum_safety_threshold
        transfer_qty = plan_copy.get("quantity") or plan_copy.get("transfer_quantity")
        if transfer_qty is not None:
            available_stock = facility_ctx.get("available_stock") or facility_ctx.get("donor_available_stock")
            safety_stock = facility_ctx.get("minimum_safety_stock") or facility_ctx.get("safety_stock_threshold", 0)

            if available_stock is not None:
                max_allowable_transfer = max(0, available_stock - safety_stock)
                if transfer_qty > max_allowable_transfer:
                    violations.append(
                        CritiqueViolation(
                            rule_name="ConservationOfSafetyStock",
                            severity=ViolationSeverity.CRITICAL_BLOCK,
                            entity_id=facility_ctx.get("facility_id", "donor-facility"),
                            message=(
                                f"Proposed transfer quantity ({transfer_qty}) exceeds allowable surplus. "
                                f"Donor facility requires {safety_stock} safety stock from {available_stock} available."
                            ),
                            remediation_suggestion=(
                                f"Cap transfer quantity to maximum allowable surplus of {max_allowable_transfer} units."
                            ),
                        )
                    )
                    # Auto-repair by clamping transfer quantity to max allowable
                    plan_copy["quantity"] = max_allowable_transfer
                    plan_copy["transfer_quantity"] = max_allowable_transfer
                    auto_repaired = True

        # 2. Shelf-Life vs Transit Duration Invariant
        # Rule: (batch_expiry_days - transit_days) >= MIN_EXPIRY_BUFFER_DAYS
        transit_hours = plan_copy.get("transit_hours") or plan_copy.get("estimated_transit_hours", 0.0)
        batch_shelf_life_days = plan_copy.get("shelf_life_days") or facility_ctx.get("batch_shelf_life_days")

        if batch_shelf_life_days is not None and transit_hours > 0:
            transit_days = transit_hours / 24.0
            remaining_after_transit = batch_shelf_life_days - transit_days
            if remaining_after_transit < self.MIN_EXPIRY_BUFFER_DAYS:
                violations.append(
                    CritiqueViolation(
                        rule_name="ShelfLifeTransitFeasibility",
                        severity=ViolationSeverity.CRITICAL_BLOCK,
                        entity_id=plan_copy.get("batch_number", "batch-unknown"),
                        message=(
                            f"Batch shelf life ({batch_shelf_life_days:.1f} days) is insufficient for "
                            f"{transit_hours:.1f}h transit. Leaves only {remaining_after_transit:.1f} days before expiry "
                            f"(minimum required: {self.MIN_EXPIRY_BUFFER_DAYS:.0f} days)."
                        ),
                        remediation_suggestion="Select an alternative batch with a later expiration date or reject transfer.",
                    )
                )

        # 3. Cold-Chain Transport Compatibility
        # Rule: If requires_cold_chain is True, transport must have validated cold-chain capability
        requires_cold_chain = med_ctx.get("requires_cold_chain", False) or plan_copy.get("requires_cold_chain", False)
        is_cold_chain_vehicle = plan_copy.get("is_cold_chain_vehicle", True)

        if requires_cold_chain and not is_cold_chain_vehicle:
            violations.append(
                CritiqueViolation(
                    rule_name="ColdChainTransportEnforcement",
                    severity=ViolationSeverity.CRITICAL_BLOCK,
                    entity_id=med_ctx.get("medicine_name", "cold-chain-medicine"),
                    message="Temperature-sensitive product (2°C - 8°C) assigned to unconditioned transport vehicle.",
                    remediation_suggestion="Upgrade dispatch assignment to refrigerated transport vehicle.",
                )
            )
            plan_copy["is_cold_chain_vehicle"] = True
            auto_repaired = True

        # 4. Phase 09 Regulatory & Traceability Invariant (Quarantine & Whitelist Checks)
        batch_status = plan_copy.get("batch_status") or facility_ctx.get("batch_status", "ACTIVE")
        is_quarantined = plan_copy.get("is_quarantined", False) or (batch_status.upper() in ["QUARANTINED", "RECALLED", "HOLD"])

        if is_quarantined:
            violations.append(
                CritiqueViolation(
                    rule_name="Phase09TraceabilityQuarantineGate",
                    severity=ViolationSeverity.CRITICAL_BLOCK,
                    entity_id=plan_copy.get("batch_number", "quarantined-batch"),
                    message="Batch is currently marked under QUARANTINE or HOLD in accordance with Phase 09 traceability.",
                    remediation_suggestion="Quarantined batch cannot be allocated or transferred under any circumstances.",
                )
            )

        # Supplier Whitelist Check for Procurement Proposals
        if plan_copy.get("strategy_type") in ["EMERGENCY_PO", "Procurement"]:
            supplier_verified = plan_copy.get("supplier_is_verified", True)
            if not supplier_verified:
                violations.append(
                    CritiqueViolation(
                        rule_name="QualifiedSupplierPolicy",
                        severity=ViolationSeverity.CRITICAL_BLOCK,
                        entity_id=plan_copy.get("supplier_name", "unverified-supplier"),
                        message="Proposed procurement order is addressed to an unverified or suspended vendor.",
                        remediation_suggestion="Select an active pre-qualified supplier from the approved vendor list (e.g. SPMC).",
                    )
                )

        # Non-Clinical Invariant Check
        # Scrutinize text recommendations for prohibited clinical diagnosis / dosage directives
        recommendation_text = str(plan_copy.get("recommendation", "")) + str(plan_copy.get("rationale", ""))
        clinical_keywords = ["prescribe", "diagnosis", "patient dose", "administer to patient", "clinical treatment"]
        for kw in clinical_keywords:
            if kw in recommendation_text.lower():
                violations.append(
                    CritiqueViolation(
                        rule_name="NonClinicalSafetyFirewall",
                        severity=ViolationSeverity.CRITICAL_BLOCK,
                        message=f"Plan generated prohibited clinical directive matching '{kw}'.",
                        remediation_suggestion="Confine directives exclusively to inventory, logistics, and PO drafting.",
                    )
                )

        # Assess validity
        has_critical = any(v.severity == ViolationSeverity.CRITICAL_BLOCK for v in violations)
        is_valid = not has_critical

        if is_valid:
            summary = "Plan verified: All physical conservation, cold-chain, and compliance invariants satisfied."
        else:
            block_count = sum(1 for v in violations if v.severity == ViolationSeverity.CRITICAL_BLOCK)
            summary = (
                f"Critique node blocked proposal with {block_count} critical invariant violation(s). "
                f"{'Auto-repaired where feasible.' if auto_repaired else 'Human intervention required.'}"
            )

        return CritiqueResult(
            is_valid=is_valid,
            violations=violations,
            auto_repaired=auto_repaired,
            repaired_plan=plan_copy if auto_repaired else None,
            critique_summary=summary,
        )

