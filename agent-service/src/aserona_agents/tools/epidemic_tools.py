"""Epidemiological Demand Modeling & Proactive Outbreak Buffer Tools.

Projects infectious disease transmission wave impacts (e.g. Dengue, Influenza, Cholera)
on clinical consumption velocities and formulates proactive stock pre-positioning
with strict distinction between verified surveillance signals and hypothetical scenarios.
"""

from __future__ import annotations

import logging
import math
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field

from aserona_agents.skills.skill_sir_surge_projection import (
    compare_surge_scenarios,
    simulate_seir_trajectory,
    SeirParameters,
    SurveillanceSignal,
    EpidemicScenarioComparison,
)

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Pydantic Schemas for Epidemic Tool Contracts
# ---------------------------------------------------------------------------

class HistoricalDemandAnalysis(BaseModel):
    """Analysis of historical consumption data prior to surge modeling."""
    medicine_code: str
    observation_days: int
    mean_daily_consumption: float
    recent_run_rate_7d: float
    consumption_trend_direction: str  # INCREASING, STABLE, DECREASING
    coefficient_of_variation: float
    data_quality_caveats: List[str] = Field(default_factory=list)


class PrepositioningTransferProposal(BaseModel):
    """Proposal to transfer buffer stock from a surplus depot to a surge facility."""
    donor_depot_id: str
    donor_depot_name: str
    recipient_facility_id: str
    recipient_facility_name: str
    medicine_code: str
    units_to_transfer: int
    donor_retained_buffer_days: float
    estimated_transit_hours: float
    urgency_level: str  # HIGH, CRITICAL, PREVENTIVE
    donor_buffer_safeguarded: bool = True


class EpidemicSurgeProjection(BaseModel):
    """Legacy and agent-facing projection model for clinical surge demand."""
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
    is_scenario_forecast: bool = True
    proposals: List[PrepositioningTransferProposal] = Field(default_factory=list)
    action_notes: List[str] = Field(default_factory=list)
    forecast_confidence_interval: Dict[str, int] = Field(default_factory=dict)
    provenance_timestamp: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


# ---------------------------------------------------------------------------
# Operational Tool Implementations
# ---------------------------------------------------------------------------

def analyze_historical_demand(
    medicine_code: str,
    daily_consumption_history: List[float],
) -> HistoricalDemandAnalysis:
    """Analyze historical consumption velocity and variance."""
    caveats: List[str] = []
    n = len(daily_consumption_history)
    if n == 0:
        return HistoricalDemandAnalysis(
            medicine_code=medicine_code,
            observation_days=0,
            mean_daily_consumption=0.0,
            recent_run_rate_7d=0.0,
            consumption_trend_direction="STABLE",
            coefficient_of_variation=0.0,
            data_quality_caveats=["No historical consumption series provided; run rate unverified."],
        )

    mean_c = sum(daily_consumption_history) / n
    recent_7d = daily_consumption_history[-7:] if n >= 7 else daily_consumption_history
    recent_mean = sum(recent_7d) / len(recent_7d)

    variance = sum((x - mean_c) ** 2 for x in daily_consumption_history) / max(1, n - 1)
    std_c = math.sqrt(variance)
    cov = round(std_c / max(0.01, mean_c), 2)

    if n < 30:
        caveats.append(f"Observation window ({n} days) is less than standard 30-day baseline.")

    trend = "STABLE"
    if recent_mean > (mean_c * 1.15):
        trend = "INCREASING"
    elif recent_mean < (mean_c * 0.85):
        trend = "DECREASING"

    return HistoricalDemandAnalysis(
        medicine_code=medicine_code,
        observation_days=n,
        mean_daily_consumption=round(mean_c, 2),
        recent_run_rate_7d=round(recent_mean, 2),
        consumption_trend_direction=trend,
        coefficient_of_variation=cov,
        data_quality_caveats=caveats,
    )


def project_epidemic_surge_demand(
    baseline_daily_consumption: float,
    current_stock: int,
    r0_transmission_rate: float = 2.4,
    outbreak_day: int = 5,
    days_to_peak: int = 14,
    disease_category: str = "VECTOR_BORNE_DENGUE",
    surveillance_signal: Optional[SurveillanceSignal] = None,
) -> EpidemicSurgeProjection:
    """Project forward clinical consumption curves and calculate buffer deficit during disease waves.

    Explicitly frames the output as a scenario model rather than a certain prediction.
    """
    normalized_day = min(1.0, max(0.0, outbreak_day / max(1, days_to_peak)))
    peak_factor = max(1.0, r0_transmission_rate * 1.35)

    growth_progress = 1.0 / (1.0 + math.exp(-6.0 * (normalized_day - 0.5)))
    current_multiplier = round(1.0 + (peak_factor - 1.0) * growth_progress, 2)

    peak_daily_consumption = round(baseline_daily_consumption * peak_factor, 1)
    effective_daily_consumption = round(baseline_daily_consumption * current_multiplier, 1)

    days_left = round(current_stock / max(0.1, effective_daily_consumption), 1)

    target_14_day_buffer = int(math.ceil(peak_daily_consumption * 14.0))
    buffer_deficit = max(0, target_14_day_buffer - current_stock)

    now = datetime.now(timezone.utc)
    breach_date = (now + timedelta(days=days_left)).strftime("%Y-%m-%d")

    # Lower and upper scenario uncertainty bounds
    lower_bound_deficit = max(0, int(math.ceil(baseline_daily_consumption * (peak_factor * 0.75) * 14.0)) - current_stock)
    upper_bound_deficit = max(0, int(math.ceil(baseline_daily_consumption * (peak_factor * 1.25) * 14.0)) - current_stock)

    notes = [
        f"Outbreak scenario: {disease_category} with simulated R0={r0_transmission_rate}",
        f"Consumption velocity accelerated from {baseline_daily_consumption} to {effective_daily_consumption} units/day",
        f"Projected buffer depletion in {days_left} days ({breach_date}) without pre-positioning",
        "SCENARIO DISCLAIMER: Projections are modelled scenario estimates; they do not represent certain public health outcomes."
    ]

    if surveillance_signal:
        if not surveillance_signal.is_verified_signal:
            notes.append(f"UNVERIFIED SIGNAL: Sourced from {surveillance_signal.surveillance_source}; requires epidemiological verification.")
        else:
            notes.append(f"VERIFIED SURVEILLANCE: Grounded by {surveillance_signal.surveillance_source} as of {surveillance_signal.observation_timestamp_utc}.")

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
        is_scenario_forecast=True,
        action_notes=notes,
        forecast_confidence_interval={
            "MILD_LOWER_DEFICIT": lower_bound_deficit,
            "EXPECTED_NOMINAL_DEFICIT": buffer_deficit,
            "SEVERE_UPPER_DEFICIT": upper_bound_deficit,
        },
    )


def formulate_surge_prepositioning_plan(
    target_facility_id: str,
    target_facility_name: str,
    medicine_code: str,
    projected_deficit: int,
    donor_depots_data: Optional[List[Dict[str, Any]]] = None,
    minimum_donor_buffer_days: float = 30.0,
    regional_depots: Optional[List[Dict[str, Any]]] = None,
) -> List[PrepositioningTransferProposal]:
    """Allocate surge pre-positioning transfers from regional depots while enforcing donor retention invariants."""
    depots_input = donor_depots_data if donor_depots_data is not None else regional_depots
    depots = depots_input if depots_input is not None else [
        {
            "depot_id": "depot-western-central",
            "depot_name": "Western Provincial Medical Depot",
            "available_stock": 2500,
            "daily_consumption": 25.0,
            "distance_km": 42.0,
        },
        {
            "depot_id": "depot-central-kandy",
            "depot_name": "Central Province Distribution Hub",
            "available_stock": 1800,
            "daily_consumption": 20.0,
            "distance_km": 85.0,
        },
    ]

    proposals: List[PrepositioningTransferProposal] = []
    remaining_deficit = projected_deficit

    for d in depots:
        if remaining_deficit <= 0:
            break

        depot_id = str(d.get("depot_id") or d.get("facility_id") or "")
        depot_name = str(d.get("depot_name") or d.get("facility_name") or "Depot")
        avail = int(d.get("available_stock", d.get("available_surplus", 0)))
        daily_c = float(d.get("daily_consumption", d.get("local_daily_burn", 10.0)))
        dist_km = float(d.get("distance_km", 50.0))

        # Enforce donor safety buffer retention: donor must retain at least minimum_donor_buffer_days
        required_retention = int(math.ceil(daily_c * minimum_donor_buffer_days))
        transferable_surplus = max(0, avail - required_retention)

        if transferable_surplus <= 0:
            continue

        allocated = min(remaining_deficit, transferable_surplus)
        remaining_deficit -= allocated

        retained_days = round((avail - allocated) / max(0.1, daily_c), 1)
        transit_hours = round(max(1.0, dist_km / 40.0), 1)

        proposals.append(
            PrepositioningTransferProposal(
                donor_depot_id=depot_id,
                donor_depot_name=depot_name,
                recipient_facility_id=target_facility_id,
                recipient_facility_name=target_facility_name,
                medicine_code=medicine_code,
                units_to_transfer=allocated,
                donor_retained_buffer_days=retained_days,
                estimated_transit_hours=transit_hours,
                urgency_level="CRITICAL" if remaining_deficit > 0 else "HIGH",
                donor_buffer_safeguarded=(retained_days >= minimum_donor_buffer_days),
            )
        )

    return proposals
