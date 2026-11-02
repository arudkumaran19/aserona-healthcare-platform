"""Epidemic Surge & Outbreak Foresight Specialist Agent.

Simulates epidemiological transmission dynamics ($R_0$) and projects healthcare
demand multipliers, days-to-stockout under pandemic surges, and multi-facility
buffer pre-positioning allocations.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from aserona_agents.tools.epidemic_tools import (
    EpidemicSurgeProjection,
    PrepositioningTransferProposal,
    formulate_surge_prepositioning_plan,
    project_epidemic_surge_demand,
)

logger = logging.getLogger(__name__)


@dataclass
class EpidemicForesightBrief:
    """Outbreak projection and stock pre-positioning brief."""
    disease_profile: str
    effective_r0: float
    surge_multiplier: float
    projected_peak_daily_consumption: float
    days_to_stockout: float
    buffer_deficit_units: int
    recommended_preposition_units: int
    prepositioning_proposals: List[Dict[str, Any]] = field(default_factory=list)
    recommendations: List[str] = field(default_factory=list)
    timestamp_utc: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class EpidemicForesightAgent:
    """Specialist sub-agent for pandemic surge modeling and inventory buffer planning."""

    def __init__(self, agent_id: str = "agent-epidemic-01"):
        self.agent_id = agent_id

    async def evaluate_surge(
        self,
        disease_profile: str,
        baseline_daily_consumption: float,
        current_stock: int,
        r0: float = 2.4,
        outbreak_day: int = 5,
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

        projection: EpidemicSurgeProjection = project_epidemic_surge_demand(
            baseline_daily_consumption=baseline_daily_consumption,
            current_stock=current_stock,
            r0_transmission_rate=r0,
            outbreak_day=outbreak_day,
            disease_category=disease_profile,
        )

        proposals_payload: List[Dict[str, Any]] = []
        if projection.buffer_deficit_units > 0:
            proposals: List[PrepositioningTransferProposal] = formulate_surge_prepositioning_plan(
                target_facility_id=target_facility_id,
                target_facility_name=target_facility_name,
                medicine_code=medicine_code,
                projected_deficit=projection.buffer_deficit_units,
                regional_depots=regional_depots,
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
