"""Epidemiological Demand Modeling & Proactive Outbreak Buffer Tools.

Projects infectious disease transmission wave impacts (e.g. Dengue, Influenza, Cholera)
on clinical consumption velocities and formulates proactive stock pre-positioning.
"""

from __future__ import annotations

import logging
import math
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class PrepositioningTransferProposal:
    donor_depot_id: str
    donor_depot_name: str
    recipient_facility_id: str
    recipient_facility_name: str
    medicine_code: str
    units_to_transfer: int
    donor_retained_buffer_days: float
    estimated_transit_hours: float
    urgency_level: str  # HIGH, CRITICAL, PREVENTIVE


@dataclass(frozen=True)
class EpidemicSurgeProjection:
    disease_category: str
    r0_transmission_rate: float
    surge_multiplier: float
    baseline_daily_consumption: float
    projected_peak_daily_consumption: float
    current_stock: int
    days_to_stockout: float
    buffer_deficit_units: int
    recommended_preposition_units: int
    projected_buffer_breach_date: str
    proposals: List[PrepositioningTransferProposal] = field(default_factory=list)
    action_notes: List[str] = field(default_factory=list)


def project_epidemic_surge_demand(
    baseline_daily_consumption: float,
    current_stock: int,
    r0_transmission_rate: float = 2.4,
    outbreak_day: int = 5,
    days_to_peak: int = 14,
    disease_category: str = "VECTOR_BORNE_DENGUE"
) -> EpidemicSurgeProjection:
    """Project forward clinical consumption curves and calculate buffer deficit during disease waves."""
    # Compute surge multiplier: Peak multiplier proportional to R0 transmission velocity
    normalized_day = min(1.0, max(0.0, outbreak_day / max(1, days_to_peak)))
    peak_factor = max(1.0, r0_transmission_rate * 1.35)

    # Sigmoidal growth curve towards peak
    growth_progress = 1.0 / (1.0 + math.exp(-6.0 * (normalized_day - 0.5)))
    current_multiplier = round(1.0 + (peak_factor - 1.0) * growth_progress, 2)

    peak_daily_consumption = round(baseline_daily_consumption * peak_factor, 1)
    effective_daily_consumption = round(baseline_daily_consumption * current_multiplier, 1)

    # Days until stock runs out under accelerated consumption
    days_left = round(current_stock / max(0.1, effective_daily_consumption), 1)

    # 14-day forward buffer requirement at peak consumption
    target_14_day_buffer = int(math.ceil(peak_daily_consumption * 14.0))
    buffer_deficit = max(0, target_14_day_buffer - current_stock)

    now = datetime.now(timezone.utc)
    breach_date = (now + timedelta(days=days_left)).strftime("%Y-%m-%d")

    notes = [
        f"Outbreak scenario: {disease_category} with R0={r0_transmission_rate}",
        f"Consumption velocity accelerated from {baseline_daily_consumption} to {effective_daily_consumption} units/day",
        f"Projected buffer depletion in {days_left} days ({breach_date}) without pre-positioning"
    ]

    return EpidemicSurgeProjection(
        disease_category=disease_category,
        r0_transmission_rate=r0_transmission_rate,
        surge_multiplier=current_multiplier,
        baseline_daily_consumption=baseline_daily_consumption,
        projected_peak_daily_consumption=peak_daily_consumption,
        current_stock=current_stock,
        days_to_stockout=days_left,
        buffer_deficit_units=buffer_deficit,
        recommended_preposition_units=buffer_deficit,
        projected_buffer_breach_date=breach_date,
        action_notes=notes
    )


def formulate_surge_prepositioning_plan(
    target_facility_id: str,
    target_facility_name: str,
    medicine_code: str,
    projected_deficit: int,
    regional_depots: Optional[List[Dict[str, Any]]] = None
) -> List[PrepositioningTransferProposal]:
    """Identify candidate regional central warehouses capable of pre-positioning stock without local stockout."""
    depots = regional_depots or [
        {
            "facility_id": "depot-central-colombo",
            "facility_name": "Colombo Central Medical Store",
            "available_surplus": 5000,
            "local_daily_burn": 120.0,
            "distance_km": 115.0
        },
        {
            "facility_id": "depot-kandy-provincial",
            "facility_name": "Kandy Provincial Warehouse",
            "available_surplus": 1800,
            "local_daily_burn": 60.0,
            "distance_km": 68.0
        }
    ]

    proposals: List[PrepositioningTransferProposal] = []
    remaining_deficit = projected_deficit

    for depot in depots:
        if remaining_deficit <= 0:
            break

        surplus = int(depot.get("available_surplus", 0))
        daily_burn = float(depot.get("local_daily_burn", 50.0))
        distance_km = float(depot.get("distance_km", 50.0))

        # Retain at least 30 days of buffer at donor depot
        safe_allocatable = max(0, surplus - int(daily_burn * 30.0))
        if safe_allocatable <= 0:
            continue

        allocated = min(remaining_deficit, safe_allocatable)
        remaining_deficit -= allocated
        donor_buffer_days = round((surplus - allocated) / max(0.1, daily_burn), 1)

        proposals.append(
            PrepositioningTransferProposal(
                donor_depot_id=str(depot.get("facility_id", "")),
                donor_depot_name=str(depot.get("facility_name", "Regional Depot")),
                recipient_facility_id=target_facility_id,
                recipient_facility_name=target_facility_name,
                medicine_code=medicine_code,
                units_to_transfer=allocated,
                donor_retained_buffer_days=donor_buffer_days,
                estimated_transit_hours=round(distance_km / 45.0, 2),
                urgency_level="CRITICAL" if donor_buffer_days < 10 else "PREVENTIVE"
            )
        )

    return proposals

