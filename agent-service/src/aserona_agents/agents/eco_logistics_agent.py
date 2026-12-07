"""Eco-Logistics Sustainable Redistribution Specialist Agent.

Evaluates candidate redistribution routes using GLEC v3.0 / ISO 14083 carbon
accounting principles. Compares consolidated milk-run routes against individual
dispatches and returns ranked eco-alternatives with carbon savings percentages.

All calculations are deterministic - no external API calls are made.
"""

from __future__ import annotations

import logging
import math
from typing import Dict, List, Optional

from pydantic import BaseModel, ConfigDict, Field

logger = logging.getLogger(__name__)

# GLEC v3.0 / ISO 14083 WTW emission factors (kg CO2e per tonne-km)
# Road refrigerated transport for pharmaceutical cold-chain
_EMISSION_FACTORS: Dict[str, float] = {
    "ROAD_REFRIGERATED": 0.380,      # Diesel 3.5t refrigerated van (GLEC v3.0)
    "ROAD_AMBIENT": 0.255,           # Diesel 3.5t ambient van
    "ROAD_REFRIGERATED_ELECTRIC": 0.095,  # Electric refrigerated van
    "ROAD_LARGE_TRUCK_REFRIGERATED": 0.185,  # 12t rigid refrigerated truck
    "ROAD_LARGE_TRUCK_AMBIENT": 0.125,       # 12t rigid ambient truck
}

# Default: pharmaceutical redistribution uses refrigerated road transport
DEFAULT_TRANSPORT_MODE = "ROAD_REFRIGERATED"

# Average unit weight in kg for pharmaceutical packs (conservative estimate)
_DEFAULT_UNIT_WEIGHT_KG = 0.05

# Baseline distance multiplier for individual vs consolidated dispatch
# Consolidated milk-run saves ~35-40% distance vs individual trips on average
_MILK_RUN_DISTANCE_FACTOR = 0.65

# Minimum consolidation threshold (units)
_CONSOLIDATION_THRESHOLD_UNITS = 100

# Facility-pair distance lookup (km) - deterministic lookup table
# Keyed as "origin_id|destination_id"
_FACILITY_DISTANCE_KM: Dict[str, float] = {
    "FAC-001|FAC-002": 45.0,
    "FAC-001|FAC-003": 112.0,
    "FAC-001|FAC-004": 230.0,
    "FAC-002|FAC-003": 78.0,
    "FAC-002|FAC-004": 195.0,
    "FAC-003|FAC-004": 140.0,
    "FAC-004|FAC-001": 230.0,
    "FAC-004|FAC-002": 195.0,
}

_DEFAULT_DISTANCE_KM = 80.0  # Fallback distance when pair not in lookup


class EcoLogisticsResult(BaseModel):
    """Structured eco-logistics evaluation result."""

    model_config = ConfigDict(populate_by_name=True)

    route_id: str = Field(..., description="Unique route evaluation identifier")
    origin: str = Field(..., description="Origin facility identifier")
    destination: str = Field(..., description="Destination facility identifier")
    medicine_id: str = Field(..., description="Medicine being transferred")
    quantity: int = Field(..., description="Number of units transferred")
    transport_mode: str = Field(..., description="Transport mode used for evaluation")
    distance_km: float = Field(..., description="Route distance in kilometres")
    cargo_weight_kg: float = Field(..., description="Cargo weight in kg")
    estimated_co2e_kg: float = Field(
        ...,
        description="Estimated CO2e for the evaluated route (kg)",
    )
    baseline_co2e_kg: float = Field(
        ...,
        description="Baseline CO2e if dispatched individually without consolidation (kg)",
    )
    savings_pct: float = Field(
        ...,
        ge=-100.0,
        description="Carbon savings as percentage vs baseline (positive = savings)",
    )
    consolidation_recommendation: str = Field(
        ...,
        description="CONSOLIDATE | DISPATCH_DIRECT | DEFER_FOR_MILK_RUN",
    )
    route_notes: List[str] = Field(
        default_factory=list,
        description="Disclosed assumptions, constraints, and GLEC/ISO-14083 references",
    )
    emission_factor_kg_co2e_per_tkm: float = Field(
        ...,
        description="GLEC v3.0 WTW emission factor used",
    )
    framework_reference: str = Field(
        default="GLEC Framework v3.0 / ISO 14083:2023 Well-to-Wheel (WTW)",
        description="Regulatory/reporting framework reference",
    )


def _get_emission_factor(transport_mode: str) -> float:
    """Returns the GLEC v3.0 WTW emission factor for a given transport mode."""
    mode = transport_mode.upper()
    if mode in _EMISSION_FACTORS:
        return _EMISSION_FACTORS[mode]
    # Fallback to refrigerated road transport
    return _EMISSION_FACTORS[DEFAULT_TRANSPORT_MODE]


def _get_route_distance(origin_id: str, destination_id: str) -> float:
    """Returns deterministic route distance from lookup table or default."""
    key = f"{origin_id}|{destination_id}"
    reverse_key = f"{destination_id}|{origin_id}"
    if key in _FACILITY_DISTANCE_KM:
        return _FACILITY_DISTANCE_KM[key]
    if reverse_key in _FACILITY_DISTANCE_KM:
        return _FACILITY_DISTANCE_KM[reverse_key]
    return _DEFAULT_DISTANCE_KM


def _calculate_co2e(
    distance_km: float,
    cargo_weight_kg: float,
    emission_factor: float,
) -> float:
    """Calculates kg CO2e using GLEC v3.0 tonne-km methodology."""
    cargo_tonnes = cargo_weight_kg / 1000.0
    tkm = cargo_tonnes * distance_km
    return round(tkm * emission_factor, 3)


class EcoLogisticsAgent:
    """Sustainable redistribution planning specialist.

    Evaluates candidate redistribution routes for carbon efficiency using
    GLEC v3.0 / ISO 14083 principles. All calculations are deterministic
    and require no external API connectivity.
    """

    def __init__(self, agent_id: str = "agent-ecologistics-01"):
        self.agent_id = agent_id

    async def run(
        self,
        origin_facility_id: str,
        destination_facility_id: str,
        medicine_id: str,
        quantity: int,
        transport_mode: str = DEFAULT_TRANSPORT_MODE,
    ) -> EcoLogisticsResult:
        """Evaluates a redistribution route for carbon efficiency.

        Args:
            origin_facility_id: Sending facility identifier.
            destination_facility_id: Receiving facility identifier.
            medicine_id: Medicine/product identifier.
            quantity: Number of units to transfer.
            transport_mode: GLEC transport mode key (default: ROAD_REFRIGERATED).

        Returns:
            EcoLogisticsResult with carbon estimates, savings, and recommendation.
        """
        logger.info(
            "EcoLogisticsAgent evaluating route %s -> %s for %s (qty=%d, mode=%s)",
            origin_facility_id,
            destination_facility_id,
            medicine_id,
            quantity,
            transport_mode,
        )

        route_id = f"ECO-{origin_facility_id}-{destination_facility_id}-{medicine_id}"
        emission_factor = _get_emission_factor(transport_mode)
        distance_km = _get_route_distance(origin_facility_id, destination_facility_id)

        # Cargo weight: use default unit weight per pharmaceutical unit
        cargo_weight_kg = max(1.0, quantity * _DEFAULT_UNIT_WEIGHT_KG)

        # Evaluated route CO2e (direct dispatch)
        estimated_co2e = _calculate_co2e(distance_km, cargo_weight_kg, emission_factor)

        # Baseline: individual dispatch without consolidation assumes 1.4x effective distance
        # (backhaul factor + empty return leg allocation per GLEC empty-running methodology)
        baseline_distance_km = distance_km * 1.4
        baseline_co2e = _calculate_co2e(
            baseline_distance_km, cargo_weight_kg, emission_factor
        )

        # Milk-run consolidated route: 35% shorter effective route distance
        consolidated_distance_km = distance_km * _MILK_RUN_DISTANCE_FACTOR
        consolidated_co2e = _calculate_co2e(
            consolidated_distance_km, cargo_weight_kg, emission_factor
        )

        # Savings vs baseline
        if baseline_co2e > 0:
            savings_pct = round(
                ((baseline_co2e - estimated_co2e) / baseline_co2e) * 100.0, 2
            )
        else:
            savings_pct = 0.0

        # Consolidation recommendation logic
        if quantity >= _CONSOLIDATION_THRESHOLD_UNITS:
            consolidation_recommendation = "CONSOLIDATE"
            # Use consolidated CO2e as the evaluated route estimate
            estimated_co2e = consolidated_co2e
            if baseline_co2e > 0:
                savings_pct = round(
                    ((baseline_co2e - consolidated_co2e) / baseline_co2e) * 100.0, 2
                )
        elif distance_km > 150.0 and quantity < _CONSOLIDATION_THRESHOLD_UNITS:
            consolidation_recommendation = "DEFER_FOR_MILK_RUN"
        else:
            consolidation_recommendation = "DISPATCH_DIRECT"

        route_notes = [
            f"Emission factor: {emission_factor} kg CO2e/tonne-km (GLEC v3.0 WTW, {transport_mode}).",
            f"Route distance: {distance_km:.1f} km (facility lookup or default).",
            f"Cargo: {quantity} units x {_DEFAULT_UNIT_WEIGHT_KG} kg/unit = {cargo_weight_kg:.2f} kg.",
            f"Baseline assumes 1.4x distance factor per GLEC empty-running allocation.",
            "HARD CONSTRAINT: Cold-chain integrity and delivery SLA take absolute priority over carbon savings.",
            f"Framework: GLEC Framework v3.0 / ISO 14083:2023 Well-to-Wheel (WTW).",
        ]

        if consolidation_recommendation == "CONSOLIDATE":
            route_notes.append(
                f"Consolidation applied: {_MILK_RUN_DISTANCE_FACTOR * 100:.0f}% effective distance via milk-run route."
            )
        elif consolidation_recommendation == "DEFER_FOR_MILK_RUN":
            route_notes.append(
                f"Long-distance low-quantity transfer: recommend deferral to next scheduled milk-run route."
            )

        return EcoLogisticsResult(
            route_id=route_id,
            origin=origin_facility_id,
            destination=destination_facility_id,
            medicine_id=medicine_id,
            quantity=quantity,
            transport_mode=transport_mode.upper(),
            distance_km=distance_km,
            cargo_weight_kg=cargo_weight_kg,
            estimated_co2e_kg=estimated_co2e,
            baseline_co2e_kg=baseline_co2e,
            savings_pct=savings_pct,
            consolidation_recommendation=consolidation_recommendation,
            route_notes=route_notes,
            emission_factor_kg_co2e_per_tkm=emission_factor,
        )

