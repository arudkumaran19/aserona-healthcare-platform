"""Skill: MKT and Product-Specific Thermal Stability Assessment (skill_mkt_arrhenius).

Provides validated mathematical functions for:
1. Mean Kinetic Temperature (MKT) via the Haynes equation (USP / WHO).
2. Product-specific Arrhenius degradation kinetics requiring validated activation energy
   and specific storage profiles (rejects universal defaults).
3. Thermal excursion duration and severity accounting with evidence reports.
"""

from __future__ import annotations

import math
from datetime import datetime, timezone
from typing import List, Optional
from pydantic import BaseModel, Field, field_validator


# Universal gas constant in kJ / (mol * K)
R_GAS_CONSTANT_KJ_MOL: float = 8.314462618e-3


class ProductStorageProfile(BaseModel):
    """Product-specific storage profile and validated stability parameters.

    Universal activation energy and universal 2C to 8C temperature bands are prohibited.
    Evaluation must be governed by approved product monograph and stability evidence.
    """
    product_code: str = Field(..., description="Unique product or medicine code")
    product_name: str = Field(..., description="Trade or generic product name")
    min_allowed_celsius: float = Field(..., description="Lower sanctioned storage limit in Celsius")
    max_allowed_celsius: float = Field(..., description="Upper sanctioned storage limit in Celsius")
    freeze_sensitive: bool = Field(True, description="Whether product undergoes irreversible denaturation upon freezing")
    freeze_threshold_celsius: float = Field(0.0, description="Temperature threshold below which freezing occurs")
    validated_activation_energy_kj_mol: float = Field(
        ...,
        gt=0.0,
        le=300.0,
        description="Validated activation energy (Ea) in kJ/mol from empirical stability study"
    )
    stability_evidence_source: str = Field(
        ...,
        min_length=5,
        description="Citation or document identifier for the validated stability study (e.g. ICH Q1A study ID)"
    )
    approved_shelf_life_months: int = Field(..., gt=0, description="Approved shelf life under sanctioned conditions")

    @field_validator("max_allowed_celsius")
    @classmethod
    def validate_temp_range(cls, v: float, info) -> float:
        min_val = info.data.get("min_allowed_celsius")
        if min_val is not None and v <= min_val:
            raise ValueError(f"max_allowed_celsius ({v}) must be strictly greater than min_allowed_celsius ({min_val})")
        return v


class TemperatureTelemetryPoint(BaseModel):
    """Single validated temperature telemetry observation."""
    timestamp_utc: str = Field(..., description="ISO 8601 UTC timestamp")
    temperature_celsius: float = Field(..., ge=-100.0, le=80.0, description="Temperature in Celsius")
    sensor_id: Optional[str] = Field(None, description="Calibrated sensor identifier")


class ArrheniusDegradationAssessment(BaseModel):
    """Deterministic Arrhenius thermal kinetic assessment output."""
    product_code: str
    product_name: str
    mkt_celsius: float
    min_observed_celsius: float
    max_observed_celsius: float
    total_telemetry_points: int
    excursion_points_count: int
    excursion_duration_minutes: int
    kinetic_acceleration_factor: float
    equivalent_baseline_hours_consumed: float
    recommended_review_action: str  # RECOMMEND_ACCEPT, RECOMMEND_PRIORITY_REVIEW, RECOMMEND_QUARANTINE_INSPECTION
    is_freeze_denatured: bool
    requires_quarantine_escalation: bool
    stability_evidence_source: str
    calculation_assumptions: List[str]
    provenance_timestamp: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


def calculate_mkt(
    readings_celsius: List[float],
    activation_energy_kj_mol: float,
) -> float:
    """Calculate Mean Kinetic Temperature (MKT) in degrees Celsius using the Haynes equation.

    Formula:
        T_MKT = (d_H / R) / (-ln( (1/n) * sum( exp(-d_H / (R * T_i)) ) ))

    Args:
        readings_celsius: List of temperature readings in degrees Celsius.
        activation_energy_kj_mol: Product-specific validated activation energy in kJ/mol.
            Universal defaults are prohibited; caller must supply validated parameter.

    Returns:
        MKT in degrees Celsius rounded to 2 decimal places.

    Raises:
        ValueError: If readings list is empty or activation energy is <= 0.
    """
    if not readings_celsius:
        raise ValueError("Cannot calculate MKT on an empty temperature series.")
    if activation_energy_kj_mol <= 0.0:
        raise ValueError(
            f"Activation energy must be strictly positive (got {activation_energy_kj_mol} kJ/mol). "
            "Universal default assumptions are prohibited."
        )

    n = len(readings_celsius)
    exp_sum = 0.0

    for temp_c in readings_celsius:
        if temp_c < -273.15:
            raise ValueError(f"Physically impossible temperature below absolute zero: {temp_c} C")
        temp_k = temp_c + 273.15
        if temp_k <= 0.0:
            continue
        exp_sum += math.exp(-activation_energy_kj_mol / (R_GAS_CONSTANT_KJ_MOL * temp_k))

    if exp_sum <= 0.0:
        return round(sum(readings_celsius) / n, 2)

    average_exp = exp_sum / n
    denominator = -math.log(average_exp)
    if denominator <= 0.0:
        return round(sum(readings_celsius) / n, 2)

    mkt_kelvin = (activation_energy_kj_mol / R_GAS_CONSTANT_KJ_MOL) / denominator
    return round(mkt_kelvin - 273.15, 2)


def evaluate_product_arrhenius_stability(
    profile: ProductStorageProfile,
    readings: List[TemperatureTelemetryPoint],
    sample_interval_minutes: int = 5,
) -> ArrheniusDegradationAssessment:
    """Evaluate product thermal stability against approved product profile using Arrhenius kinetics.

    Does not infer actual chemical potency or remaining shelf life without physical assay.
    Provides a conservative kinetic degradation index to support authorized pharmacist review.

    Args:
        profile: Product-specific validated storage profile.
        readings: Time-ordered validated telemetry observations.
        sample_interval_minutes: Minutes represented by each sample (default 5 min).

    Returns:
        ArrheniusDegradationAssessment with transparent metrics, assumptions, and recommendations.
    """
    if not readings:
        raise ValueError(f"No telemetry readings provided for product {profile.product_code}.")

    raw_temps = [r.temperature_celsius for r in readings]
    min_temp = min(raw_temps)
    max_temp = max(raw_temps)
    total_pts = len(raw_temps)

    # 1. Compute MKT with validated Ea
    mkt = calculate_mkt(raw_temps, profile.validated_activation_energy_kj_mol)

    # 2. Storage corridor midpoint in Kelvin
    baseline_midpoint_c = (profile.min_allowed_celsius + profile.max_allowed_celsius) / 2.0
    baseline_midpoint_k = baseline_midpoint_c + 273.15

    # 3. Detect excursions and freezing
    excursion_indices = [
        i for i, t in enumerate(raw_temps)
        if t < profile.min_allowed_celsius or t > profile.max_allowed_celsius
    ]
    excursion_pts = len(excursion_indices)
    excursion_duration_min = excursion_pts * sample_interval_minutes

    freeze_detected = False
    if profile.freeze_sensitive:
        freeze_pts = [t for t in raw_temps if t < profile.freeze_threshold_celsius]
        # Cumulative freezing >= 15 min or single severe freeze
        if len(freeze_pts) * sample_interval_minutes >= 15 or any(t < (profile.freeze_threshold_celsius - 2.0) for t in freeze_pts):
            freeze_detected = True

    # 4. Kinetic acceleration factor based on MKT vs sanctioned midpoint
    mkt_k = mkt + 273.15
    exponent = (profile.validated_activation_energy_kj_mol / R_GAS_CONSTANT_KJ_MOL) * (
        (1.0 / baseline_midpoint_k) - (1.0 / mkt_k)
    )
    bounded_exponent = max(-20.0, min(20.0, exponent))
    acceleration_factor = round(math.exp(bounded_exponent), 3)

    # 5. Equivalent baseline storage hours consumed during excursion
    excursion_hours = excursion_duration_min / 60.0
    equiv_hours = round(excursion_hours * acceleration_factor, 2)

    # 6. Recommendation formulation
    assumptions = [
        f"Kinetic evaluation uses product-specific Ea = {profile.validated_activation_energy_kj_mol} kJ/mol "
        f"sourced from {profile.stability_evidence_source}.",
        f"Sanctioned storage corridor: [{profile.min_allowed_celsius} C, {profile.max_allowed_celsius} C].",
        "Arrhenius degradation index models zero-order or pseudo-first-order shelf degradation; "
        "it does not infer actual potency without analytical laboratory assay.",
        "Backend inventory services control actual facility quarantine state; this tool outputs review recommendations."
    ]

    action = "RECOMMEND_ACCEPT"
    requires_quarantine = False

    if freeze_detected:
        action = "RECOMMEND_QUARANTINE_INSPECTION"
        requires_quarantine = True
        assumptions.append("Irreversible freeze-denaturation risk detected below approved freezing threshold.")
    elif max_temp >= profile.max_allowed_celsius + 7.0 and excursion_duration_min >= 30:
        action = "RECOMMEND_QUARANTINE_INSPECTION"
        requires_quarantine = True
        assumptions.append(f"Severe temperature excursion ({max_temp} C) exceeds corridor upper bound by >= 7.0 C.")
    elif excursion_duration_min > 0:
        if equiv_hours > 72.0:
            action = "RECOMMEND_QUARANTINE_INSPECTION"
            requires_quarantine = True
            assumptions.append(f"Cumulative degradation exceeds 72.0 equivalent baseline hours ({equiv_hours} hrs).")
        else:
            action = "RECOMMEND_PRIORITY_REVIEW"
            requires_quarantine = False
            assumptions.append(f"Moderate excursion ({excursion_duration_min} min); recommend priority pharmacist disposition.")

    return ArrheniusDegradationAssessment(
        product_code=profile.product_code,
        product_name=profile.product_name,
        mkt_celsius=mkt,
        min_observed_celsius=round(min_temp, 2),
        max_observed_celsius=round(max_temp, 2),
        total_telemetry_points=total_pts,
        excursion_points_count=excursion_pts,
        excursion_duration_minutes=excursion_duration_min,
        kinetic_acceleration_factor=acceleration_factor,
        equivalent_baseline_hours_consumed=equiv_hours,
        recommended_review_action=action,
        is_freeze_denatured=freeze_detected,
        requires_quarantine_escalation=requires_quarantine,
        stability_evidence_source=profile.stability_evidence_source,
        calculation_assumptions=assumptions,
    )

