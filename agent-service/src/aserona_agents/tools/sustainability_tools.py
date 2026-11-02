"""Green Logistics & Carbon Footprint Optimization Tools.

Calculates freight transport emissions (kg CO2e) under the Global Logistics
Emissions Council (GLEC) framework and evaluates route consolidation / milk-run bundling.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional

logger = logging.getLogger(__name__)

# GLEC baseline emission factors (kg CO2e per ton-km)
EMISSION_FACTORS: Dict[str, float] = {
    "REFRIGERATED_VAN_3_5T": 0.285,  # Temperature-controlled refrigerated van with APU
    "AMBIENT_VAN_3_5T": 0.195,       # Standard ambient cargo van
    "ELECTRIC_VAN_3_5T": 0.065,      # Battery electric medical delivery van
    "HEAVY_TRUCK_12T": 0.120         # Regional central distribution freight truck
}


@dataclass(frozen=True)
class CarbonFootprintResult:
    distance_km: float
    cargo_weight_kg: float
    vehicle_type: str
    total_co2e_kg: float
    baseline_unbundled_co2e_kg: float
    co2e_saved_kg: float
    savings_percentage: float
    consolidation_applied: bool
    diagnostic_notes: List[str] = field(default_factory=list)


@dataclass(frozen=True)
class ConsolidatedMilkRunLeg:
    route_id: str
    origin_name: str
    stops: List[str]
    total_distance_km: float
    total_cargo_kg: float
    total_co2e_kg: float
    trips_eliminated: int


def calculate_transport_carbon_emissions(
    distance_km: float,
    cargo_weight_kg: float = 500.0,
    vehicle_type: str = "REFRIGERATED_VAN_3_5T"
) -> float:
    """Calculate freight greenhouse gas emissions in kg CO2e for a delivery leg."""
    ton_km = (cargo_weight_kg / 1000.0) * max(0.1, distance_km)
    factor = EMISSION_FACTORS.get(vehicle_type, 0.285)
    return round(ton_km * factor, 3)


def optimize_route_milk_run(
    individual_transfer_legs: List[Dict[str, Any]],
    vehicle_type: str = "REFRIGERATED_VAN_3_5T"
) -> CarbonFootprintResult:
    """Evaluate multi-hospital route bundling to consolidate individual point-to-point transfers into a shared milk run."""
    if not individual_transfer_legs:
        return CarbonFootprintResult(
            distance_km=0.0,
            cargo_weight_kg=0.0,
            vehicle_type=vehicle_type,
            total_co2e_kg=0.0,
            baseline_unbundled_co2e_kg=0.0,
            co2e_saved_kg=0.0,
            savings_percentage=0.0,
            consolidation_applied=False,
            diagnostic_notes=["No active transfer legs provided for consolidation analysis"]
        )

    # Calculate baseline unbundled emissions (each leg run as separate round trip)
    unbundled_distance = 0.0
    total_weight = 0.0

    for leg in individual_transfer_legs:
        dist = float(leg.get("distance_km", 25.0))
        # Point to point without return consolidation travels out and back
        unbundled_distance += dist * 1.8
        total_weight += float(leg.get("cargo_weight_kg", 150.0))

    baseline_emissions = calculate_transport_carbon_emissions(
        distance_km=unbundled_distance,
        cargo_weight_kg=total_weight,
        vehicle_type=vehicle_type
    )

    # Consolidated milk run: sequenced stops eliminate redundant back-and-forth legs
    consolidated_distance = sum(float(leg.get("distance_km", 25.0)) for leg in individual_transfer_legs) * 1.15
    consolidated_emissions = calculate_transport_carbon_emissions(
        distance_km=consolidated_distance,
        cargo_weight_kg=total_weight,
        vehicle_type=vehicle_type
    )

    saved_emissions = max(0.0, round(baseline_emissions - consolidated_emissions, 3))
    savings_pct = round((saved_emissions / max(0.001, baseline_emissions)) * 100.0, 1)

    notes = [
        f"Consolidated {len(individual_transfer_legs)} point-to-point transfers into an optimized milk-run circuit",
        f"Reduced travel distance from {round(unbundled_distance, 1)} km to {round(consolidated_distance, 1)} km",
        f"Prevented {saved_emissions} kg CO2e emissions ({savings_pct}% environmental efficiency gain)"
    ]

    return CarbonFootprintResult(
        distance_km=round(consolidated_distance, 1),
        cargo_weight_kg=round(total_weight, 1),
        vehicle_type=vehicle_type,
        total_co2e_kg=consolidated_emissions,
        baseline_unbundled_co2e_kg=baseline_emissions,
        co2e_saved_kg=saved_emissions,
        savings_percentage=savings_pct,
        consolidation_applied=len(individual_transfer_legs) > 1,
        diagnostic_notes=notes
    )

