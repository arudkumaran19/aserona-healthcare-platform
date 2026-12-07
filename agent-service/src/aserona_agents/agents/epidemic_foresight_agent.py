"""Epidemic Surge & Outbreak Foresight Specialist Agent.

Simulates epidemiological transmission dynamics ($R_0$) and projects healthcare
demand multipliers, days-to-stockout under pandemic surges, and multi-facility
proactive 14-day buffer pre-positioning allocations.

Enforces strict Pydantic structured output, tool binding, prompt injection defense,
and deterministic mock LLM failover.
"""

from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field

from aserona_agents.llm.provider import LLMProvider
from aserona_agents.safety.input_guard import InputGuard
from aserona_agents.tools.epidemic_tools import (
    EpidemicSurgeProjection,
    PrepositioningTransferProposal,
    formulate_surge_prepositioning_plan,
    project_epidemic_surge_demand,
)

logger = logging.getLogger(__name__)


class EpidemicForesightBrief(BaseModel):
    """Outbreak projection and stock pre-positioning brief."""
    model_config = ConfigDict(populate_by_name=True)

    disease_profile: str = Field(..., description="Epidemic scenario, pathogen, or vector syndrome")
    effective_r0: float = Field(..., ge=0.0, description="Effective transmission reproduction rate")
    surge_multiplier: float = Field(..., ge=1.0, description="Peak demand expansion factor over baseline")
    projected_peak_daily_consumption: float = Field(..., ge=0.0, description="Estimated peak daily burn rate")
    days_to_stockout: float = Field(..., ge=0.0, description="Estimated days until physical inventory depletion")
    buffer_deficit_units: int = Field(default=0, ge=0, description="Total units short of recommended reserve")
    recommended_preposition_units: int = Field(default=0, ge=0, description="Units to pre-fill across facilities")
    prepositioning_proposals: List[Dict[str, Any]] = Field(default_factory=list, description="Proactive inter-facility transfer orders")
    recommendations: List[str] = Field(default_factory=list, description="Actionable directives for epidemic response teams")
    timestamp_utc: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class EpidemicForesightAgent:
    """Specialist sub-agent for pandemic surge modeling and inventory buffer planning."""

    def __init__(
        self,
        agent_id: str = "agent-epidemic-01",
        llm_provider: Optional[LLMProvider] = None,
    ):
        self.agent_id = agent_id
        self.llm_provider = llm_provider

    async def evaluate_surge(
        self,
        disease_profile: str,
        baseline_daily_consumption: float,
        current_stock: int,
        r0: float = 2.4,
        outbreak_day: int = 5,
        days_to_peak: int = 14,
        target_facility_id: str = "fac-target-01",
        target_facility_name: str = "General Hospital",
        medicine_code: str = "MED-IV-SAL",
        regional_depots: Optional[List[Dict[str, Any]]] = None,
    ) -> EpidemicForesightBrief:
        """Projects outbreak demand and generates network pre-positioning transfers."""
        logger.info(
            "EpidemicForesightAgent projecting surge for %s with R0=%.2f",
            disease_profile,
            r0,
        )

        # 1. Prompt Injection & Security Defense Gate
        screening_text = f"{disease_profile} {target_facility_id} {target_facility_name} {medicine_code}"
        guard_result = InputGuard.screen(screening_text)
        if not guard_result.is_safe:
            logger.warning("EpidemicForesightAgent blocked hostile input: %s", guard_result.reasons)
            return EpidemicForesightBrief(
                disease_profile=disease_profile,
                effective_r0=r0,
                surge_multiplier=1.0,
                projected_peak_daily_consumption=baseline_daily_consumption,
                days_to_stockout=0.0,
                buffer_deficit_units=0,
                recommended_preposition_units=0,
                prepositioning_proposals=[],
                recommendations=[f"Epidemic evaluation aborted: {guard_result.refusal_reason}"],
            )

        # 2. Deterministic Algorithmic Tool Binding
        projection: EpidemicSurgeProjection = project_epidemic_surge_demand(
            baseline_daily_consumption=baseline_daily_consumption,
            current_stock=current_stock,
            r0_transmission_rate=r0,
            outbreak_day=outbreak_day,
            days_to_peak=days_to_peak,
            disease_category=disease_profile,
        )

        proposals_payload: List[Dict[str, Any]] = []
        if projection.buffer_deficit_units > 0:
            proposals: List[PrepositioningTransferProposal] = formulate_surge_prepositioning_plan(
                target_facility_id=target_facility_id,
                target_facility_name=target_facility_name,
                medicine_code=medicine_code,
                projected_deficit=projection.buffer_deficit_units,
                donor_depots_data=regional_depots,
            )
            for p in proposals:
                proposals_payload.append({
                    "donor_depot_id": p.donor_depot_id,
                    "donor_depot_name": p.donor_depot_name,
                    "recipient_facility_id": p.recipient_facility_id,
                    "recipient_facility_name": p.recipient_facility_name,
                    "units_to_transfer": p.units_to_transfer,
                    "donor_retained_buffer_days": p.donor_retained_buffer_days,
                    "estimated_transit_hours": p.estimated_transit_hours,
                    "urgency_level": p.urgency_level,
                })

        recommendations = list(projection.action_notes)
        if projection.days_to_stockout < 7.0:
            recommendations.append("Immediate emergency order dispatch required: less than 7 days stock remaining.")

        # 3. LLM Synthesis with Deterministic Failover
        if self.llm_provider:
            try:
                if await self.llm_provider.is_available():
                    prompt = (
                        f"Epidemic Outbreak: {disease_profile} (R0={r0}). Peak multiplier is {projection.surge_multiplier}x. "
                        f"Current stock provides {projection.days_to_stockout:.1f} days of supply. Buffer deficit: {projection.buffer_deficit_units} units. "
                        f"Provide a proactive 14-day surge pre-fill recommendation for disaster management."
                    )
                    llm_text = await self.llm_provider.generate(
                        prompt,
                        system_prompt="You are an epidemic logistics officer. Provide 1 proactive surge pre-fill recommendation."
                    )
                    if llm_text and llm_text.strip():
                        recommendations.insert(0, f"Proactive Strategy: {llm_text.strip()}")
            except Exception as ex:
                logger.warning("EpidemicForesightAgent LLM call failed (%s); failing over to deterministic output.", ex)

        return EpidemicForesightBrief(
            disease_profile=disease_profile,
            effective_r0=r0,
            surge_multiplier=projection.surge_multiplier,
            projected_peak_daily_consumption=projection.projected_peak_daily_consumption,
            days_to_stockout=projection.days_to_stockout,
            buffer_deficit_units=projection.buffer_deficit_units,
            recommended_preposition_units=projection.recommended_preposition_units,
            prepositioning_proposals=proposals_payload,
            recommendations=recommendations,
        )
