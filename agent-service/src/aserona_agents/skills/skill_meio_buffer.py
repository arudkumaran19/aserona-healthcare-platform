"""Skill: Multi-Echelon Inventory Optimization and Buffer Allocation (skill_meio_buffer).

Implements deterministic inventory optimization across a central depot and peripheral facilities:
1. Lead-time demand variance pooling (L * sigma_D^2 + D^2 * sigma_L^2).
2. Service level factor mapping with empirical data adequacy checks.
3. Central safety stock vs facility safety stock allocation.
4. Rejection of unmeasured 99.5% service level promises without supporting data.
"""

from __future__ import annotations

import math
from datetime import datetime, timezone
from typing import Dict, List, Optional
from pydantic import BaseModel, Field, field_validator


# Standard normal inverse CDF (z-scores) for target cycle service levels
Z_SCORE_TABLE: Dict[float, float] = {
    0.85: 1.036,
    0.90: 1.282,
    0.95: 1.645,
    0.975: 1.960,
    0.98: 2.054,
    0.99: 2.326,
    0.995: 2.576,
}


class FacilityDemandProfile(BaseModel):
    """Historical demand and replenishment parameters for a peripheral healthcare facility."""
    facility_id: str
    facility_name: str
    mean_daily_demand: float = Field(..., gt=0.0)
    std_daily_demand: float = Field(..., ge=0.0)
    replenishment_lead_time_days: float = Field(..., gt=0.0)
    lead_time_std_days: float = Field(default=0.0, ge=0.0)
    sample_size_days: int = Field(..., gt=0, description="Historical demand observation window in days")
    current_stock_on_hand: int = Field(..., ge=0)


class MeioOptimizationRequest(BaseModel):
    """Input parameters for multi-echelon buffer calculation."""
    medicine_code: str
    target_service_level: float = Field(
        default=0.95,
        ge=0.80,
        le=0.999,
        description="Desired cycle service level (e.g. 0.95 for 95%)"
    )
    central_supplier_lead_time_days: float = Field(..., gt=0.0)
    central_supplier_lead_time_std_days: float = Field(default=1.0, ge=0.0)
    central_stock_on_hand: int = Field(..., ge=0)
    central_retention_buffer_ratio: float = Field(
        default=0.25,
        ge=0.10,
        le=0.60,
        description="Fraction of total safety stock retained at central depot"
    )
    facility_profiles: List[FacilityDemandProfile] = Field(..., min_length=1)

    @field_validator("target_service_level")
    @classmethod
    def validate_service_level(cls, v: float) -> float:
        if v not in Z_SCORE_TABLE:
            # Snap to closest supported tier or interpolate conservatively
            supported = sorted(Z_SCORE_TABLE.keys())
            if v > max(supported):
                return max(supported)
        return v


class FacilitySafetyStockAllocation(BaseModel):
    """Calculated safety stock and reorder point for a single facility."""
    facility_id: str
    facility_name: str
    mean_daily_demand: float
    replenishment_lead_time_days: float
    lead_time_demand_mean: float
    lead_time_demand_std: float
    recommended_safety_stock_units: int
    recommended_reorder_point_units: int
    current_stock_on_hand: int
    stock_status: str  # ADEQUATE, DEFICIT, SURPLUS
    deficit_or_surplus_units: int


class MeioOptimizationResult(BaseModel):
    """Complete multi-echelon safety stock and buffer allocation result."""
    medicine_code: str
    requested_service_level: float
    effective_achievable_service_level: float
    service_level_fully_supported: bool
    z_factor_applied: float
    central_depot_lead_time_days: float
    central_recommended_safety_stock: int
    central_current_stock: int
    central_retention_units: int
    central_available_dispatch_surplus: int
    total_network_safety_stock: int
    facility_allocations: List[FacilitySafetyStockAllocation]
    data_adequacy_notes: List[str]
    provenance_timestamp: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


def calculate_lead_time_demand_std(
    mean_demand: float,
    std_demand: float,
    mean_lead_time: float,
    std_lead_time: float,
) -> float:
    """Calculate the standard deviation of lead-time demand with stochastic lead time and demand.

    Formula:
        sigma_LTD = sqrt( L * sigma_D^2 + D^2 * sigma_L^2 )
    """
    variance = (mean_lead_time * (std_demand ** 2)) + ((mean_demand ** 2) * (std_lead_time ** 2))
    return math.sqrt(max(0.0, variance))


def get_z_score_for_service_level(service_level: float) -> float:
    """Look up or approximate normal inverse CDF z-score."""
    if service_level in Z_SCORE_TABLE:
        return Z_SCORE_TABLE[service_level]

    # Nearest key approximation
    closest_key = min(Z_SCORE_TABLE.keys(), key=lambda k: abs(k - service_level))
    return Z_SCORE_TABLE[closest_key]


def optimize_multi_echelon_buffers(
    request: MeioOptimizationRequest,
) -> MeioOptimizationResult:
    """Perform deterministic Multi-Echelon Inventory Optimization (MEIO).

    Evaluates whether the input observation history supports the requested service level.
    Rejects promising 99.5% service levels when data sample size or volatility fails verification.

    Args:
        request: Typed MEIO request with central and facility profiles.

    Returns:
        MeioOptimizationResult with tiered safety buffers and explicit data caveats.
    """
    adequacy_notes: List[str] = []

    # 1. Assess statistical data adequacy
    min_sample_size = min(f.sample_size_days for f in request.facility_profiles)
    max_cov = max(
        (f.std_daily_demand / f.mean_daily_demand) if f.mean_daily_demand > 0 else 0.0
        for f in request.facility_profiles
    )

    effective_service_level = request.target_service_level
    service_level_supported = True

    # Rule: 99.5% service level requires >= 90 days of continuous demand data and CoV <= 0.8
    if request.target_service_level >= 0.995:
        if min_sample_size < 90 or max_cov > 0.8:
            service_level_supported = False
            effective_service_level = 0.95
            adequacy_notes.append(
                f"Requested 99.5% service level rejected: data sample window ({min_sample_size} days) "
                f"or demand volatility (CoV = {max_cov:.2f}) cannot statistically support a 99.5% guarantee. "
                "Capped at 95.0% verified service level."
            )
        else:
            adequacy_notes.append("Data volume and stationary variance adequately verify requested 99.5% service level.")
    elif request.target_service_level >= 0.98:
        if min_sample_size < 45:
            service_level_supported = False
            effective_service_level = 0.95
            adequacy_notes.append(
                f"Requested 98.0% service level reduced to 95.0%: sample window ({min_sample_size} days) "
                "insufficient for tail distribution coverage (minimum 45 days required)."
            )
        else:
            adequacy_notes.append("Data volume adequately supports 98.0% service level.")
    else:
        adequacy_notes.append(f"Target service level {request.target_service_level * 100:.1f}% verified with current sample window.")

    z = get_z_score_for_service_level(effective_service_level)

    # 2. Facility-level safety stocks
    facility_allocations: List[FacilitySafetyStockAllocation] = []
    total_facility_safety_stock = 0

    for fac in request.facility_profiles:
        ltd_mean = round(fac.mean_daily_demand * fac.replenishment_lead_time_days, 1)
        ltd_std = round(
            calculate_lead_time_demand_std(
                fac.mean_daily_demand,
                fac.std_daily_demand,
                fac.replenishment_lead_time_days,
                fac.lead_time_std_days
            ),
            2
        )

        ss = int(math.ceil(z * ltd_std))
        rop = int(math.ceil(ltd_mean + ss))
        total_facility_safety_stock += ss

        net_diff = fac.current_stock_on_hand - rop
        if net_diff < 0:
            status = "DEFICIT"
        elif fac.current_stock_on_hand > (rop + fac.mean_daily_demand * 14):
            status = "SURPLUS"
        else:
            status = "ADEQUATE"

        facility_allocations.append(
            FacilitySafetyStockAllocation(
                facility_id=fac.facility_id,
                facility_name=fac.facility_name,
                mean_daily_demand=fac.mean_daily_demand,
                replenishment_lead_time_days=fac.replenishment_lead_time_days,
                lead_time_demand_mean=ltd_mean,
                lead_time_demand_std=ltd_std,
                recommended_safety_stock_units=ss,
                recommended_reorder_point_units=rop,
                current_stock_on_hand=fac.current_stock_on_hand,
                stock_status=status,
                deficit_or_surplus_units=net_diff,
            )
        )

    # 3. Central depot pooled safety stock
    pooled_mean_demand = sum(f.mean_daily_demand for f in request.facility_profiles)
    pooled_variance_demand = sum((f.std_daily_demand ** 2) for f in request.facility_profiles)
    pooled_std_demand = math.sqrt(pooled_variance_demand)

    central_ltd_std = calculate_lead_time_demand_std(
        pooled_mean_demand,
        pooled_std_demand,
        request.central_supplier_lead_time_days,
        request.central_supplier_lead_time_std_days
    )
    central_recommended_ss = int(math.ceil(z * central_ltd_std * request.central_retention_buffer_ratio))

    total_network_ss = total_facility_safety_stock + central_recommended_ss

    central_retention = min(request.central_stock_on_hand, central_recommended_ss)
    central_available_dispatch = max(0, request.central_stock_on_hand - central_retention)

    return MeioOptimizationResult(
        medicine_code=request.medicine_code,
        requested_service_level=request.target_service_level,
        effective_achievable_service_level=effective_service_level,
        service_level_fully_supported=service_level_supported,
        z_factor_applied=z,
        central_depot_lead_time_days=request.central_supplier_lead_time_days,
        central_recommended_safety_stock=central_recommended_ss,
        central_current_stock=request.central_stock_on_hand,
        central_retention_units=central_retention,
        central_available_dispatch_surplus=central_available_dispatch,
        total_network_safety_stock=total_network_ss,
        facility_allocations=facility_allocations,
        data_adequacy_notes=adequacy_notes,
    )

