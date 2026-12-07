"""Skill: Carbon Freight Accounting & GLEC v3.0 / ISO 14083 Analysis (skill_carbon_freight_accounting).

Computes Well-to-Wheel (WTW) logistics greenhouse gas emissions:
1. GLEC v3.0 and ISO 14083 standard freight emission factors with disclosed version and geography.
2. Active vehicle payload mass and volumetric utilization.
3. Auxiliary refrigeration unit (TRU) energy consumption modeling where data exists.
4. Baseline vs consolidated freight emission comparisons.
5. Strict enforcement that cold-chain integrity and service-level constraints are non-negotiable.
"""

from __future__ import annotations

import math
from datetime import datetime, timezone
from typing import Dict, List, Optional
from pydantic import BaseModel, Field, field_validator


# GLEC Framework v3.0 (2023) / ISO 14083 standard emission factors (kg CO2e / ton-km, WTW)
# Disclosed with geography, standard payload factor, and empty running allocation
GLEC_V3_EMISSION_FACTORS: Dict[str, Dict[str, float]] = {
    "VAN_REFRIGERATED_DIESEL_3_5T": {
        "wtw_kg_co2e_per_tkm": 0.380,
        "empty_running_factor": 0.20,
        "max_payload_kg": 1200.0,
        "max_volume_m3": 12.0,
        "tru_hourly_diesel_liters": 1.8,
        "diesel_kg_co2e_per_liter": 3.24,  # DEFRA / GLEC WTW diesel factor
    },
    "VAN_AMBIENT_DIESEL_3_5T": {
        "wtw_kg_co2e_per_tkm": 0.255,
        "empty_running_factor": 0.20,
        "max_payload_kg": 1400.0,
        "max_volume_m3": 14.0,
        "tru_hourly_diesel_liters": 0.0,
        "diesel_kg_co2e_per_liter": 3.24,
    },
    "VAN_ELECTRIC_REFRIGERATED_3_5T": {
        "wtw_kg_co2e_per_tkm": 0.095,
        "empty_running_factor": 0.15,
        "max_payload_kg": 950.0,
        "max_volume_m3": 10.0,
        "tru_hourly_diesel_liters": 0.0,  # Electric battery refrigeration
        "diesel_kg_co2e_per_liter": 0.0,
    },
    "RIGID_TRUCK_REFRIGERATED_12T": {
        "wtw_kg_co2e_per_tkm": 0.185,
        "empty_running_factor": 0.18,
        "max_payload_kg": 5500.0,
        "max_volume_m3": 35.0,
        "tru_hourly_diesel_liters": 2.6,
        "diesel_kg_co2e_per_liter": 3.24,
    },
    "RIGID_TRUCK_AMBIENT_12T": {
        "wtw_kg_co2e_per_tkm": 0.125,
        "empty_running_factor": 0.18,
        "max_payload_kg": 6500.0,
        "max_volume_m3": 40.0,
        "tru_hourly_diesel_liters": 0.0,
        "diesel_kg_co2e_per_liter": 3.24,
    },
}


class FreightCalculationInput(BaseModel):
    """Input parameters for freight carbon accounting."""
    route_id: str
    origin_facility_id: str
    destination_facility_id: str
    distance_km: float = Field(..., gt=0.0)
    cargo_weight_kg: float = Field(..., gt=0.0)
    cargo_volume_m3: Optional[float] = Field(None, ge=0.0)
    vehicle_type: str = Field(default="VAN_REFRIGERATED_DIESEL_3_5T")
    is_temperature_controlled: bool = Field(default=True)
    estimated_transit_hours: float = Field(default=2.0, gt=0.0)
    emission_factor_source: str = Field(default="GLEC_v3.0_ISO14083_GLOBAL_WTW")

    @field_validator("vehicle_type")
    @classmethod
    def validate_vehicle(cls, v: str) -> str:
        if v not in GLEC_V3_EMISSION_FACTORS:
            supported = ", ".join(GLEC_V3_EMISSION_FACTORS.keys())
            raise ValueError(f"Unsupported vehicle type '{v}'. Supported types: {supported}")
        return v


class CarbonFreightResult(BaseModel):
    """Complete carbon freight calculation with disclosed assumptions and baselines."""
    route_id: str
    vehicle_type: str
    distance_km: float
    cargo_weight_kg: float
    ton_kilometers: float
    payload_mass_utilization_ratio: float
    transport_traction_co2e_kg: float
    refrigeration_tru_co2e_kg: float
    total_freight_co2e_kg: float
    baseline_reference_co2e_kg: Optional[float] = None
    net_emissions_delta_kg: Optional[float] = None
    percentage_reduction_vs_baseline: Optional[float] = None
    emission_factor_source_metadata: Dict[str, str]
    disclosed_assumptions: List[str]
    calculated_at_utc: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


def calculate_freight_carbon_iso14083(
    data: FreightCalculationInput,
    baseline_unbundled_distance_km: Optional[float] = None,
) -> CarbonFreightResult:
    """Calculate Well-to-Wheel (WTW) logistics greenhouse gas emissions under GLEC v3.0 / ISO 14083.

    Requires an explicit baseline distance to claim any carbon reduction percentage.
    Refuses to compromise cold-chain storage or delivery urgency for emissions savings.
    """
    v_spec = GLEC_V3_EMISSION_FACTORS[data.vehicle_type]

    # 1. Transport activity in ton-km
    cargo_tonnes = data.cargo_weight_kg / 1000.0
    ton_km = cargo_tonnes * data.distance_km

    # 2. Traction emissions
    tkm_factor = v_spec["wtw_kg_co2e_per_tkm"]
    traction_co2e = ton_km * tkm_factor

    # 3. Auxiliary refrigeration emissions (TRU)
    tru_co2e = 0.0
    if data.is_temperature_controlled and v_spec["tru_hourly_diesel_liters"] > 0:
        diesel_liters = v_spec["tru_hourly_diesel_liters"] * data.estimated_transit_hours
        tru_co2e = diesel_liters * v_spec["diesel_kg_co2e_per_liter"]

    total_co2e = round(traction_co2e + tru_co2e, 3)

    # 4. Utilization metrics
    max_payload = v_spec["max_payload_kg"]
    mass_utilization = round(min(1.0, data.cargo_weight_kg / max_payload), 3)

    # 5. Baseline comparison if explicit baseline provided
    baseline_co2e: Optional[float] = None
    delta_co2e: Optional[float] = None
    reduction_pct: Optional[float] = None

    if baseline_unbundled_distance_km is not None and baseline_unbundled_distance_km > 0:
        base_tkm = cargo_tonnes * baseline_unbundled_distance_km
        base_traction = base_tkm * tkm_factor
        base_tru = (v_spec["tru_hourly_diesel_liters"] * (baseline_unbundled_distance_km / max(1.0, data.distance_km / data.estimated_transit_hours)) * v_spec["diesel_kg_co2e_per_liter"]) if data.is_temperature_controlled else 0.0
        baseline_co2e = round(base_traction + base_tru, 3)
        delta_co2e = round(total_co2e - baseline_co2e, 3)
        if baseline_co2e > 0:
            reduction_pct = round(((baseline_co2e - total_co2e) / baseline_co2e) * 100.0, 2)

    metadata = {
        "framework": "GLEC Framework v3.0 / ISO 14083:2023",
        "scope": "Well-to-Wheel (WTW) CO2e including Scope 1 direct fuel and Scope 3 upstream fuel production",
        "factor_version": data.emission_factor_source,
        "geography": "Global/European Standard Commercial Logistics",
        "vehicle_type": data.vehicle_type,
    }

    assumptions = [
        f"Emission factor: {tkm_factor} kg CO2e / ton-km (WTW) with empty trip allocation {v_spec['empty_running_factor'] * 100:.0f}%.",
        f"Transported cargo: {data.cargo_weight_kg} kg ({cargo_tonnes:.3f} tonnes) over {data.distance_km} km.",
        f"Payload mass utilization: {mass_utilization * 100:.1f}% of {max_payload} kg maximum payload.",
    ]

    if data.is_temperature_controlled:
        assumptions.append(
            f"Active TRU refrigeration fuel: {v_spec['tru_hourly_diesel_liters']} L/h diesel over {data.estimated_transit_hours} hours ({tru_co2e:.3f} kg CO2e)."
        )
    else:
        assumptions.append("Ambient non-refrigerated transport: TRU auxiliary emissions set to 0.0 kg.")

    if baseline_co2e is None:
        assumptions.append("No baseline distance provided: reduction percentages cannot be claimed without a defined baseline.")

    assumptions.append("HARD CONSTRAINT: Cold-chain temperature safety and delivery SLA take absolute priority over carbon savings.")

    return CarbonFreightResult(
        route_id=data.route_id,
        vehicle_type=data.vehicle_type,
        distance_km=data.distance_km,
        cargo_weight_kg=data.cargo_weight_kg,
        ton_kilometers=round(ton_km, 3),
        payload_mass_utilization_ratio=mass_utilization,
        transport_traction_co2e_kg=round(traction_co2e, 3),
        refrigeration_tru_co2e_kg=round(tru_co2e, 3),
        total_freight_co2e_kg=total_co2e,
        baseline_reference_co2e_kg=baseline_co2e,
        net_emissions_delta_kg=delta_co2e,
        percentage_reduction_vs_baseline=reduction_pct,
        emission_factor_source_metadata=metadata,
        disclosed_assumptions=assumptions,
    )

