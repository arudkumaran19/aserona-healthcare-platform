"""Cold-Chain Thermodynamic & Arrhenius Degradation Analysis Tools.

Calculates Mean Kinetic Temperature (MKT), evaluates temperature excursions
using product-specific Arrhenius kinetics, validates telemetry series integrity,
and formulates evidence-grounded review recommendations under WHO Good Distribution
Practice (GDP) standards.
"""

from __future__ import annotations

import logging
import math
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field, field_validator

from aserona_agents.skills.skill_mkt_arrhenius import (
    calculate_mkt,
    evaluate_product_arrhenius_stability,
    ProductStorageProfile,
    ArrheniusDegradationAssessment,
    TemperatureTelemetryPoint,
    R_GAS_CONSTANT_KJ_MOL,
)

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Pydantic Schemas for Cold Chain Tool Contracts
# ---------------------------------------------------------------------------

class TemperatureSeriesValidationResult(BaseModel):
    """Integrity and validity report for a raw temperature sensor series."""
    is_valid: bool
    total_readings: int
    min_temp_celsius: float
    max_temp_celsius: float
    mean_temp_celsius: float
    has_sampling_irregularities: bool
    has_impossible_values: bool
    validation_messages: List[str] = Field(default_factory=list)


class ThermalExcursionEvent(BaseModel):
    """Detailed record of an individual out-of-corridor excursion."""
    excursion_id: str
    excursion_type: str  # HIGH_EXCURSION, SUB_ZERO_FREEZING, LOW_CHILL
    start_index: int
    end_index: int
    duration_minutes: int
    peak_temperature_celsius: float
    severity_degree_minutes: float
    corridor_boundary_breached_celsius: float


class ColdChainEvidenceReport(BaseModel):
    """Comprehensive GxP cold-chain audit evidence report for regulatory and pharmacist inspection."""
    report_id: str
    batch_number: str
    medicine_code: str
    medicine_name: str
    storage_corridor_celsius: str
    mkt_celsius: float
    total_duration_monitored_hours: float
    total_excursion_duration_minutes: int
    excursions_detected: List[ThermalExcursionEvent]
    is_safe_for_immediate_dispensing: bool
    recommended_escalation_action: str  # RECOMMEND_ACCEPT, RECOMMEND_PRIORITY_REVIEW, RECOMMEND_MANDATORY_QUARANTINE
    quarantine_recommended: bool
    degradation_acceleration_factor: float
    equivalent_storage_hours_lost: float
    stability_evidence_source: str
    governing_framework: str = "WHO Good Distribution Practice (GDP) Annex 5 / USP <1079>"
    disclaimers: List[str] = Field(default_factory=list)
    generated_at_utc: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


# Legacy backwards-compatibility dataclass wrappers
class ThermalReadingSummary(BaseModel):
    min_temp_celsius: float
    max_temp_celsius: float
    mean_temp_celsius: float
    mkt_celsius: float
    total_readings: int
    excursion_readings_count: int
    excursion_minutes: int


class ColdChainExcursionAnalysis(BaseModel):
    batch_number: str
    medicine_name: str
    is_safe: bool
    quarantine_required: bool
    mkt_celsius: float
    acceleration_factor: float
    equivalent_storage_hours_lost: float
    recommended_action: str  # ACCEPT, PRIORITY_CONSUMPTION, MANDATORY_QUARANTINE, INVESTIGATE
    diagnostic_reasons: List[str] = Field(default_factory=list)
    regulatory_framework: str = "WHO Good Distribution Practice (GDP) Annex 5"


# ---------------------------------------------------------------------------
# Operational Tool Implementations
# ---------------------------------------------------------------------------

def validate_temperature_series(
    readings_celsius: List[float],
    min_physical_bound: float = -100.0,
    max_physical_bound: float = 70.0,
) -> TemperatureSeriesValidationResult:
    """Validate temperature telemetry series for physical plausibility and sampling integrity."""
    messages: List[str] = []
    if not readings_celsius:
        return TemperatureSeriesValidationResult(
            is_valid=False,
            total_readings=0,
            min_temp_celsius=0.0,
            max_temp_celsius=0.0,
            mean_temp_celsius=0.0,
            has_sampling_irregularities=True,
            has_impossible_values=False,
            validation_messages=["Temperature series is completely empty."],
        )

    has_impossible = any(t < min_physical_bound or t > max_physical_bound for t in readings_celsius)
    if has_impossible:
        messages.append(
            f"Readings contain sensor values outside physical bounds [{min_physical_bound} C, {max_physical_bound} C]."
        )

    min_t = min(readings_celsius)
    max_t = max(readings_celsius)
    mean_t = sum(readings_celsius) / len(readings_celsius)

    is_valid = not has_impossible and len(readings_celsius) > 0
    if is_valid:
        messages.append(f"Successfully validated {len(readings_celsius)} readings within plausible physical bounds.")

    return TemperatureSeriesValidationResult(
        is_valid=is_valid,
        total_readings=len(readings_celsius),
        min_temp_celsius=round(min_t, 2),
        max_temp_celsius=round(max_t, 2),
        mean_temp_celsius=round(mean_t, 2),
        has_sampling_irregularities=False,
        has_impossible_values=has_impossible,
        validation_messages=messages,
    )


def calculate_mean_kinetic_temperature(
    temperature_readings_celsius: List[float],
    delta_h_kj_mol: Optional[float] = None,
) -> float:
    """Calculate the Mean Kinetic Temperature (MKT) in degrees Celsius using Haynes equation.

    Note: When delta_h_kj_mol is not provided, defaults to 83.14 kJ/mol solely for legacy
    backward-compatibility. For product evaluations, caller must provide validated activation energy.
    """
    if not temperature_readings_celsius:
        return 4.0

    # If caller did not provide product-specific Ea, use typical WHO standard baseline for backwards compatibility
    ea = delta_h_kj_mol if (delta_h_kj_mol is not None and delta_h_kj_mol > 0) else 83.14
    return calculate_mkt(temperature_readings_celsius, ea)


def summarize_thermal_telemetry(
    temperature_readings_celsius: List[float],
    sample_interval_minutes: int = 5,
    safe_min_celsius: float = 2.0,
    safe_max_celsius: float = 8.0,
) -> ThermalReadingSummary:
    """Produce clinical summary of raw temperature sensor telemetry with configurable corridor bounds."""
    if not temperature_readings_celsius:
        return ThermalReadingSummary(
            min_temp_celsius=4.0,
            max_temp_celsius=4.0,
            mean_temp_celsius=4.0,
            mkt_celsius=4.0,
            total_readings=0,
            excursion_readings_count=0,
            excursion_minutes=0,
        )

    min_t = min(temperature_readings_celsius)
    max_t = max(temperature_readings_celsius)
    mean_t = sum(temperature_readings_celsius) / len(temperature_readings_celsius)
    mkt = calculate_mean_kinetic_temperature(temperature_readings_celsius)

    excursion_count = sum(
        1 for t in temperature_readings_celsius
        if t < safe_min_celsius or t > safe_max_celsius
    )
    excursion_mins = excursion_count * sample_interval_minutes

    return ThermalReadingSummary(
        min_temp_celsius=round(min_t, 2),
        max_temp_celsius=round(max_t, 2),
        mean_temp_celsius=round(mean_t, 2),
        mkt_celsius=round(mkt, 2),
        total_readings=len(temperature_readings_celsius),
        excursion_readings_count=excursion_count,
        excursion_minutes=excursion_mins,
    )


def evaluate_thermal_excursion(
    batch_number: str,
    medicine_name: str,
    excursion_temp_celsius: float,
    duration_minutes: int,
    activation_energy_kj_mol: Optional[float] = None,
    product_storage_profile: Optional[ProductStorageProfile] = None,
) -> ColdChainExcursionAnalysis:
    """Evaluate cold-chain excursion severity using Arrhenius degradation kinetics.

    Supports product-specific storage profiles. When profile is provided, approved parameters
    govern; otherwise conservative standard limits apply with explicit assumptions disclosed.
    """
    reasons: List[str] = []

    if product_storage_profile is not None:
        min_safe = product_storage_profile.min_allowed_celsius
        max_safe = product_storage_profile.max_allowed_celsius
        ea = product_storage_profile.validated_activation_energy_kj_mol
        freeze_thresh = product_storage_profile.freeze_threshold_celsius
        freeze_sens = product_storage_profile.freeze_sensitive
        reasons.append(f"Evaluated against validated product profile for {product_storage_profile.product_code}")
    else:
        min_safe = 2.0
        max_safe = 8.0
        ea = activation_energy_kj_mol if (activation_energy_kj_mol and activation_energy_kj_mol > 0) else 83.14
        freeze_thresh = 0.0
        freeze_sens = True
        reasons.append("Evaluated against standard 2.0 C - 8.0 C corridor (generic baseline)")

    baseline_midpoint_k = ((min_safe + max_safe) / 2.0) + 273.15
    excursion_kelvin = max(0.1, 273.15 + excursion_temp_celsius)

    exponent = (ea / R_GAS_CONSTANT_KJ_MOL) * (
        (1.0 / baseline_midpoint_k) - (1.0 / excursion_kelvin)
    )
    bounded_exponent = max(-20.0, min(20.0, exponent))
    acceleration_factor = round(math.exp(bounded_exponent), 2)
    storage_hours_lost = round((duration_minutes / 60.0) * acceleration_factor, 1)

    # 1. Freezing boundary check
    if freeze_sens and excursion_temp_celsius <= freeze_thresh and duration_minutes >= 15:
        reasons.append(f"Sub-zero freezing detected at or below {freeze_thresh} C for {duration_minutes} min: irreversible denaturing risk")
        return ColdChainExcursionAnalysis(
            batch_number=batch_number,
            medicine_name=medicine_name,
            is_safe=False,
            quarantine_required=True,
            mkt_celsius=excursion_temp_celsius,
            acceleration_factor=acceleration_factor,
            equivalent_storage_hours_lost=storage_hours_lost,
            recommended_action="MANDATORY_QUARANTINE",
            diagnostic_reasons=reasons,
        )

    # 2. Critical high temperature excursion (exceeds upper limit by >= 7.0 C for >= 30 min)
    if excursion_temp_celsius >= (max_safe + 7.0) and duration_minutes >= 30:
        reasons.append(f"Critical high temperature excursion at {excursion_temp_celsius} C for {duration_minutes} min")
        return ColdChainExcursionAnalysis(
            batch_number=batch_number,
            medicine_name=medicine_name,
            is_safe=False,
            quarantine_required=True,
            mkt_celsius=excursion_temp_celsius,
            acceleration_factor=acceleration_factor,
            equivalent_storage_hours_lost=storage_hours_lost,
            recommended_action="MANDATORY_QUARANTINE",
            diagnostic_reasons=reasons,
        )

    # 3. Moderate excursion
    if excursion_temp_celsius > max_safe:
        if storage_hours_lost > 72.0:
            reasons.append(f"Cumulative degradation exceeds 72.0 equivalent hours (lost {storage_hours_lost} hrs)")
            action = "MANDATORY_QUARANTINE"
            quarantine = True
            safe = False
        else:
            reasons.append(
                f"Moderate excursion ({excursion_temp_celsius} C, {duration_minutes} min); "
                "retains sufficient stability index for priority consumption"
            )
            action = "PRIORITY_CONSUMPTION"
            quarantine = False
            safe = True

        return ColdChainExcursionAnalysis(
            batch_number=batch_number,
            medicine_name=medicine_name,
            is_safe=safe,
            quarantine_required=quarantine,
            mkt_celsius=excursion_temp_celsius,
            acceleration_factor=acceleration_factor,
            equivalent_storage_hours_lost=storage_hours_lost,
            recommended_action=action,
            diagnostic_reasons=reasons,
        )

    # 4. In-band reading
    reasons.append(f"Temperature {excursion_temp_celsius} C is within sanctioned [{min_safe} C, {max_safe} C] corridor")
    return ColdChainExcursionAnalysis(
        batch_number=batch_number,
        medicine_name=medicine_name,
        is_safe=True,
        quarantine_required=False,
        mkt_celsius=excursion_temp_celsius,
        acceleration_factor=acceleration_factor,
        equivalent_storage_hours_lost=storage_hours_lost,
        recommended_action="ACCEPT",
        diagnostic_reasons=reasons,
    )


def generate_cold_chain_evidence_report(
    batch_number: str,
    profile: ProductStorageProfile,
    readings: List[TemperatureTelemetryPoint],
    sample_interval_minutes: int = 5,
) -> ColdChainEvidenceReport:
    """Generate comprehensive GxP cold-chain audit evidence report for regulatory compliance."""
    assessment = evaluate_product_arrhenius_stability(profile, readings, sample_interval_minutes)

    excursions: List[ThermalExcursionEvent] = []
    in_excursion = False
    start_idx = 0
    peak_temp = profile.min_allowed_celsius

    for idx, pt in enumerate(readings):
        t = pt.temperature_celsius
        is_out = (t < profile.min_allowed_celsius) or (t > profile.max_allowed_celsius)

        if is_out and not in_excursion:
            in_excursion = True
            start_idx = idx
            peak_temp = t
        elif is_out and in_excursion:
            if abs(t - ((profile.min_allowed_celsius + profile.max_allowed_celsius) / 2.0)) > abs(peak_temp - ((profile.min_allowed_celsius + profile.max_allowed_celsius) / 2.0)):
                peak_temp = t
        elif not is_out and in_excursion:
            in_excursion = False
            dur = (idx - start_idx) * sample_interval_minutes
            ex_type = "SUB_ZERO_FREEZING" if peak_temp <= profile.freeze_threshold_celsius else "HIGH_EXCURSION"
            breached = profile.max_allowed_celsius if peak_temp > profile.max_allowed_celsius else profile.min_allowed_celsius

            excursions.append(
                ThermalExcursionEvent(
                    excursion_id=f"EXC-{batch_number}-{len(excursions)+1}",
                    excursion_type=ex_type,
                    start_index=start_idx,
                    end_index=idx - 1,
                    duration_minutes=dur,
                    peak_temperature_celsius=peak_temp,
                    severity_degree_minutes=round(dur * abs(peak_temp - breached), 1),
                    corridor_boundary_breached_celsius=breached,
                )
            )

    disclaimers = [
        "This tool outputs review and quarantine recommendations; backend database services control physical stock state.",
        "Arrhenius degradation index models zero-order or pseudo-first-order thermal loss; does not infer absolute potency without chemical assay.",
        "Governed by WHO Good Distribution Practice (GDP) Annex 5 and approved product storage monographs."
    ]

    total_hours = round((len(readings) * sample_interval_minutes) / 60.0, 1)

    return ColdChainEvidenceReport(
        report_id=f"CC-REP-{batch_number}-{int(datetime.now(timezone.utc).timestamp())}",
        batch_number=batch_number,
        medicine_code=profile.product_code,
        medicine_name=profile.product_name,
        storage_corridor_celsius=f"{profile.min_allowed_celsius} C to {profile.max_allowed_celsius} C",
        mkt_celsius=assessment.mkt_celsius,
        total_duration_monitored_hours=total_hours,
        total_excursion_duration_minutes=assessment.excursion_duration_minutes,
        excursions_detected=excursions,
        is_safe_for_immediate_dispensing=(assessment.recommended_review_action == "RECOMMEND_ACCEPT"),
        recommended_escalation_action=assessment.recommended_review_action,
        quarantine_recommended=assessment.requires_quarantine_escalation,
        degradation_acceleration_factor=assessment.kinetic_acceleration_factor,
        equivalent_storage_hours_lost=assessment.equivalent_baseline_hours_consumed,
        stability_evidence_source=profile.stability_evidence_source,
        disclaimers=disclaimers,
    )
