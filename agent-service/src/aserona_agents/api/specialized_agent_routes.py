"""Specialized sub-agent API routes for Aserona Healthcare Platform.

Exposes REST endpoints for:
1. Cold Chain & Arrhenius Thermal Telemetry Evaluation
2. GS1 Lot Recall & Blast Radius Quarantine Containment
3. Formulary & ATC Generic Equivalence Packaging Analysis
4. Epidemiological Outbreak Surge & Stock Pre-Positioning
5. Supplier Performance & Dual-Sourcing Risk Evaluation
"""

from __future__ import annotations

import logging
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Header, HTTPException, status
from pydantic import BaseModel, Field

from aserona_agents.agents.cold_chain_agent import ColdChainAgent
from aserona_agents.agents.recall_containment_agent import RecallContainmentAgent
from aserona_agents.agents.formulary_agent import FormularyAgent
from aserona_agents.agents.epidemic_foresight_agent import EpidemicForesightAgent
from aserona_agents.agents.supplier_risk_agent import SupplierRiskAgent
from aserona_agents.config import get_settings
from aserona_agents.safety.rbac import (
    COORDINATOR_ALLOWED_ROLES,
    AccessDenied,
    require_role,
)

logger = logging.getLogger(__name__)

specialized_router = APIRouter(prefix="/api/agents", tags=["specialized-agents"])


def _check_internal_token(x_internal_token: str | None) -> bool:
    cfg = get_settings()
    expected_token = cfg.internal_service_token
    if expected_token and x_internal_token == expected_token:
        return True
    return False


def _extract_user_token(x_user_token: str | None, authorization: str | None) -> str | None:
    if x_user_token and x_user_token.strip():
        return x_user_token.strip()
    if authorization and authorization.lower().startswith("bearer "):
        return authorization[7:].strip()
    return None


def _authorise(user_token: str | None, has_valid_internal_token: bool = False) -> None:
    if has_valid_internal_token and not user_token:
        return
    try:
        require_role(user_token, COORDINATOR_ALLOWED_ROLES, "Specialized Healthcare Sub-Agents")
    except AccessDenied as error:
        raise HTTPException(status_code=error.status, detail=error.message) from error


# ---------------------------------------------------------------------------
# Request and Response Models
# ---------------------------------------------------------------------------

class ColdChainEvaluationRequest(BaseModel):
    batch_number: str = Field(..., description="Batch/Lot number under investigation")
    facility_id: str = Field(..., description="Healthcare facility holding the stock")
    readings_celsius: List[float] = Field(..., description="Sequential temperature sensor readings in degrees C")
    medicine_name: str = Field(default="Thermosensitive Biologic", description="Commercial or generic medicine name")
    sample_interval_minutes: int = Field(default=5, description="Sensor sampling interval in minutes")
    activation_energy_kj_mol: float = Field(default=83.14, description="Degradation activation energy Ea (kJ/mol)")


class RecallContainmentRequest(BaseModel):
    recall_id: str = Field(..., description="Official recall notice identifier")
    target_lot_number: str = Field(..., description="Compromised lot identifier")
    target_gtin: str = Field(..., description="GS1 14-digit Global Trade Item Number")
    recall_class: str = Field(default="CLASS_I", description="Regulatory severity: CLASS_I, CLASS_II, CLASS_III")
    exposed_facilities_data: Optional[List[Dict[str, Any]]] = Field(None, description="Current surveyed facilities")
    central_depot: Optional[Dict[str, Any]] = Field(None, description="Target quarantine depot details")


class FormularyEquivalenceRequest(BaseModel):
    medicine_id: str = Field(..., description="Medicine identifier or product code")
    needed_quantity: Optional[int] = Field(None, description="Deficit quantity requiring substitution")
    source_strength_mg: Optional[float] = Field(None, description="Strength of unavailable formulation (mg)")
    target_strength_mg: Optional[float] = Field(None, description="Strength of substitute formulation (mg)")


class EpidemicSurgeRequest(BaseModel):
    disease_profile: str = Field(..., description="Epidemic syndrome or pathogen (e.g. VECTOR_BORNE_DENGUE)")
    baseline_daily_consumption: float = Field(..., description="Pre-outbreak daily burn rate")
    current_stock: int = Field(..., description="Available inventory on hand")
    r0: float = Field(default=2.4, description="Effective transmission reproduction rate")
    outbreak_day: int = Field(default=5, description="Current elapsed days since epidemic onset")
    regional_depots: Optional[List[Dict[str, Any]]] = Field(None, description="Candidate supply hubs")


class SupplierRiskRequest(BaseModel):
    supplier_id: str = Field(..., description="Vendor identifier")
    planned_order_quantity: Optional[int] = Field(None, description="Total units planned for procurement")
    backup_supplier_id: Optional[str] = Field(None, description="Secondary vendor ID for dual sourcing")


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------

@specialized_router.post("/cold-chain/evaluate")
async def evaluate_cold_chain(
    request: ColdChainEvaluationRequest,
    x_internal_token: str | None = Header(None),
    x_user_token: str | None = Header(None),
    authorization: str | None = Header(None),
) -> Dict[str, Any]:
    valid_internal = _check_internal_token(x_internal_token)
    user_token = _extract_user_token(x_user_token, authorization)
    _authorise(user_token, has_valid_internal_token=valid_internal)

    agent = ColdChainAgent()
    assessment = await agent.evaluate_batch(
        batch_number=request.batch_number,
        facility_id=request.facility_id,
        readings_celsius=request.readings_celsius,
        medicine_name=request.medicine_name,
        sample_interval_minutes=request.sample_interval_minutes,
        activation_energy_kj_mol=request.activation_energy_kj_mol,
    )

    return {
        "batch_number": assessment.batch_number,
        "medicine_name": assessment.medicine_name,
        "facility_id": assessment.facility_id,
        "total_telemetry_points": assessment.total_telemetry_points,
        "mean_kinetic_temperature_c": assessment.mean_kinetic_temperature_c,
        "status": assessment.status,
        "action": assessment.action,
        "reasoning": assessment.reasoning,
        "acceleration_factor": assessment.acceleration_factor,
        "equivalent_hours_lost": assessment.equivalent_hours_lost,
        "evidence": assessment.evidence,
        "timestamp_utc": assessment.timestamp_utc,
        "non_clinical_disclaimer": assessment.non_clinical_disclaimer,
    }


@specialized_router.post("/recall/containment")
async def execute_recall_containment(
    request: RecallContainmentRequest,
    x_internal_token: str | None = Header(None),
    x_user_token: str | None = Header(None),
    authorization: str | None = Header(None),
) -> Dict[str, Any]:
    valid_internal = _check_internal_token(x_internal_token)
    user_token = _extract_user_token(x_user_token, authorization)
    _authorise(user_token, has_valid_internal_token=valid_internal)

    agent = RecallContainmentAgent()
    plan = await agent.execute_containment(
        recall_id=request.recall_id,
        target_lot_number=request.target_lot_number,
        target_gtin=request.target_gtin,
        exposed_facilities_data=request.exposed_facilities_data,
        central_depot=request.central_depot,
        recall_class=request.recall_class,
    )

    return {
        "recall_id": plan.recall_id,
        "target_lot_number": plan.target_lot_number,
        "target_gtin": plan.target_gtin,
        "classification_level": plan.classification_level,
        "containment_status": plan.containment_status,
        "total_units_quarantined": plan.total_units_quarantined,
        "active_in_transit_units": plan.active_in_transit_units,
        "affected_facility_count": plan.affected_facility_count,
        "facilities_exposed": plan.facilities_exposed,
        "reverse_manifest_id": plan.reverse_manifest_id,
        "reverse_legs": plan.reverse_legs,
        "action_items": plan.action_items,
        "timestamp_utc": plan.timestamp_utc,
        "regulatory_disclaimer": plan.regulatory_disclaimer,
    }


@specialized_router.post("/formulary/equivalents")
async def find_formulary_equivalents(
    request: FormularyEquivalenceRequest,
    x_internal_token: str | None = Header(None),
    x_user_token: str | None = Header(None),
    authorization: str | None = Header(None),
) -> Dict[str, Any]:
    valid_internal = _check_internal_token(x_internal_token)
    user_token = _extract_user_token(x_user_token, authorization)
    _authorise(user_token, has_valid_internal_token=valid_internal)

    agent = FormularyAgent()
    rec = await agent.find_equivalents(
        medicine_id=request.medicine_id,
        needed_quantity=request.needed_quantity,
        source_strength_mg=request.source_strength_mg,
        target_strength_mg=request.target_strength_mg,
    )

    return {
        "origin_medicine_id": rec.origin_medicine_id,
        "active_ingredient": rec.active_ingredient,
        "atc_code": rec.atc_code,
        "candidates_count": rec.candidates_count,
        "candidate_options": rec.candidate_options,
        "conversion_calculation": rec.conversion_calculation,
        "reasoning": rec.reasoning,
        "timestamp_utc": rec.timestamp_utc,
        "non_clinical_disclaimer": rec.non_clinical_disclaimer,
    }


@specialized_router.post("/epidemic/forecast")
async def forecast_epidemic_surge(
    request: EpidemicSurgeRequest,
    x_internal_token: str | None = Header(None),
    x_user_token: str | None = Header(None),
    authorization: str | None = Header(None),
) -> Dict[str, Any]:
    valid_internal = _check_internal_token(x_internal_token)
    user_token = _extract_user_token(x_user_token, authorization)
    _authorise(user_token, has_valid_internal_token=valid_internal)

    agent = EpidemicForesightAgent()
    brief = await agent.evaluate_surge(
        disease_profile=request.disease_profile,
        baseline_daily_consumption=request.baseline_daily_consumption,
        current_stock=request.current_stock,
        r0=request.r0,
        outbreak_day=request.outbreak_day,
        regional_depots=request.regional_depots,
    )

    return {
        "disease_profile": brief.disease_profile,
        "effective_r0": brief.effective_r0,
        "surge_multiplier": brief.surge_multiplier,
        "projected_peak_daily_consumption": brief.projected_peak_daily_consumption,
        "days_to_stockout": brief.days_to_stockout,
        "buffer_deficit_units": brief.buffer_deficit_units,
        "recommended_preposition_units": brief.recommended_preposition_units,
        "prepositioning_proposals": brief.prepositioning_proposals,
        "recommendations": brief.recommendations,
        "timestamp_utc": brief.timestamp_utc,
    }


@specialized_router.post("/supplier-risk/evaluate")
async def evaluate_supplier_risk(
    request: SupplierRiskRequest,
    x_internal_token: str | None = Header(None),
    x_user_token: str | None = Header(None),
    authorization: str | None = Header(None),
) -> Dict[str, Any]:
    valid_internal = _check_internal_token(x_internal_token)
    user_token = _extract_user_token(x_user_token, authorization)
    _authorise(user_token, has_valid_internal_token=valid_internal)

    agent = SupplierRiskAgent()
    eval_result = await agent.evaluate_supplier(
        supplier_id=request.supplier_id,
        planned_order_quantity=request.planned_order_quantity,
        backup_supplier_id=request.backup_supplier_id,
    )

    dual_split = None
    if eval_result.dual_sourcing_recommendation:
        ds = eval_result.dual_sourcing_recommendation
        dual_split = {
            "primary_supplier_id": ds.primary_supplier_id,
            "primary_share_pct": ds.primary_share_pct,
            "primary_order_quantity": ds.primary_order_quantity,
            "secondary_supplier_id": ds.secondary_supplier_id,
            "secondary_share_pct": ds.secondary_share_pct,
            "secondary_order_quantity": ds.secondary_order_quantity,
            "risk_mitigation_rationale": ds.risk_mitigation_rationale,
        }

    return {
        "supplier_id": eval_result.supplier_id,
        "supplier_name": eval_result.supplier_name,
        "risk_tier": eval_result.risk_tier,
        "is_reliable": eval_result.is_reliable,
        "on_time_delivery_rate": eval_result.on_time_delivery_rate,
        "fulfillment_rate": eval_result.fulfillment_rate,
        "average_lead_time_days": eval_result.average_lead_time_days,
        "lead_time_variance_days": eval_result.lead_time_variance_days,
        "data_quality_caveats": eval_result.data_quality_caveats,
        "dual_sourcing_recommendation": dual_split,
        "summary_text": eval_result.summary_text,
        "timestamp_utc": eval_result.timestamp_utc,
    }

