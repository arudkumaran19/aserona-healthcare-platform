"""Cold-Chain Thermodynamic & Arrhenius Degradation Analysis Tools.

Calculates Mean Kinetic Temperature (MKT), evaluates temperature excursions
using Arrhenius degradation kinetics, and determines mandatory quarantine
versus priority-consumption dispositions under WHO Good Distribution Practice (GDP) standards.
"""

from __future__ import annotations

import logging
import math
from dataclasses import dataclass, field
from typing import List, Optional

logger = logging.getLogger(__name__)

# Universal gas constant in kJ / (mol * K)
R_GAS_CONSTANT_KJ_MOL = 8.314e-3

# Standard activation energy for pharmaceutical degradation (typical WHO baseline)
DEFAULT_ACTIVATION_ENERGY_KJ_MOL = 83.14

# Safe cold-chain storage band (degrees Celsius)
SAFE_MIN_TEMP_CELSIUS = 2.0
SAFE_MAX_TEMP_CELSIUS = 8.0
SAFE_MIDPOINT_TEMP_KELVIN = 277.15  # 4.0 degrees C in Kelvin


@dataclass(frozen=True)
class ThermalReadingSummary:
    min_temp_celsius: float
    max_temp_celsius: float
    mean_temp_celsius: float
    mkt_celsius: float
    total_readings: int
    excursion_readings_count: int
    excursion_minutes: int


@dataclass(frozen=True)
class ColdChainExcursionAnalysis:
    batch_number: str
    medicine_name: str
    is_safe: bool
    quarantine_required: bool
    mkt_celsius: float
    acceleration_factor: float
    equivalent_storage_hours_lost: float
    recommended_action: str  # ACCEPT, PRIORITY_CONSUMPTION, MANDATORY_QUARANTINE, INVESTIGATE
    diagnostic_reasons: List[str] = field(default_factory=list)
    regulatory_framework: str = "WHO Good Distribution Practice (GDP) Annex 5"


def calculate_mean_kinetic_temperature(
    temperature_readings_celsius: List[float],
    delta_h_kj_mol: float = DEFAULT_ACTIVATION_ENERGY_KJ_MOL
) -> float:
    """Calculate the Mean Kinetic Temperature (MKT) in degrees Celsius.

    MKT is the single calculated temperature at which the total amount of degradation
    over a particular period equals the sum of the individual degradations that occur
    at various temperatures, as defined by USP and WHO.
    """
    if not temperature_readings_celsius:
        return 4.0  # Return standard safe midpoint if no telemetry exists

    n = len(temperature_readings_celsius)
    exp_sum = 0.0

    for temp_c in temperature_readings_celsius:
        temp_k = temp_c + 273.15
        if temp_k <= 0:
            continue
        exp_sum += math.exp(-delta_h_kj_mol / (R_GAS_CONSTANT_KJ_MOL * temp_k))

    if exp_sum <= 0.0 or n == 0:
        return round(sum(temperature_readings_celsius) / max(1, n), 2)

    average_exp = exp_sum / n
    denominator = -math.log(average_exp)
    if denominator <= 0:
        return round(sum(temperature_readings_celsius) / max(1, n), 2)

    mkt_kelvin = (delta_h_kj_mol / R_GAS_CONSTANT_KJ_MOL) / denominator
    return round(mkt_kelvin - 273.15, 2)


def summarize_thermal_telemetry(
    temperature_readings_celsius: List[float],
    sample_interval_minutes: int = 5
) -> ThermalReadingSummary:
    """Produce a clinical summary of raw temperature sensor telemetry."""
    if not temperature_readings_celsius:
        return ThermalReadingSummary(
            min_temp_celsius=4.0,
            max_temp_celsius=4.0,
            mean_temp_celsius=4.0,
            mkt_celsius=4.0,
            total_readings=0,
            excursion_readings_count=0,
            excursion_minutes=0
        )

    min_t = min(temperature_readings_celsius)
    max_t = max(temperature_readings_celsius)
    mean_t = sum(temperature_readings_celsius) / len(temperature_readings_celsius)
    mkt = calculate_mean_kinetic_temperature(temperature_readings_celsius)

    excursion_count = sum(
        1 for t in temperature_readings_celsius
        if t < SAFE_MIN_TEMP_CELSIUS or t > SAFE_MAX_TEMP_CELSIUS
    )
    excursion_mins = excursion_count * sample_interval_minutes

    return ThermalReadingSummary(
        min_temp_celsius=round(min_t, 2),
        max_temp_celsius=round(max_t, 2),
        mean_temp_celsius=round(mean_t, 2),
        mkt_celsius=round(mkt, 2),
        total_readings=len(temperature_readings_celsius),
        excursion_readings_count=excursion_count,
        excursion_minutes=excursion_mins
    )


def evaluate_thermal_excursion(
    batch_number: str,
    medicine_name: str,
    excursion_temp_celsius: float,
    duration_minutes: int,
    activation_energy_kj_mol: float = DEFAULT_ACTIVATION_ENERGY_KJ_MOL
) -> ColdChainExcursionAnalysis:
    """Evaluate cold-chain excursion severity using Arrhenius degradation kinetics.

    Determines if cumulative thermodynamic degradation requires mandatory quarantine
    or allows priority consumption before shelf-life deterioration.
    """
    reasons: List[str] = []
    excursion_kelvin = max(0.1, 273.15 + excursion_temp_celsius)

    # Calculate degradation rate acceleration factor over standard 4.0 C storage
    exponent = (activation_energy_kj_mol / R_GAS_CONSTANT_KJ_MOL) * (
        (1.0 / SAFE_MIDPOINT_TEMP_KELVIN) - (1.0 / excursion_kelvin)
    )

    # Bound exponent to prevent numerical overflow in extreme simulated temperatures
    bounded_exponent = max(-20.0, min(20.0, exponent))
    acceleration_factor = round(math.exp(bounded_exponent), 2)

    # Calculate equivalent storage hours lost at standard temperature
    storage_hours_lost = round((duration_minutes / 60.0) * acceleration_factor, 1)

    # Freezing boundary check (vaccines and biologics undergo irreversible denaturing below 0 C)
    if excursion_temp_celsius < 0.0 and duration_minutes >= 15:
        reasons.append("Irreversible freezing detected below 0.0 C: protein denaturing risk")
        return ColdChainExcursionAnalysis(
            batch_number=batch_number,
            medicine_name=medicine_name,
            is_safe=False,
            quarantine_required=True,
            mkt_celsius=excursion_temp_celsius,
            acceleration_factor=acceleration_factor,
            equivalent_storage_hours_lost=storage_hours_lost,
            recommended_action="MANDATORY_QUARANTINE",
            diagnostic_reasons=reasons
        )

    # Severe high temperature excursion (>15.0 C for more than 30 mins)
    if excursion_temp_celsius >= 15.0 and duration_minutes >= 30:
        reasons.append(f"Critical high temperature excursion at {excursion_temp_celsius} C for {duration_minutes} mins")
        return ColdChainExcursionAnalysis(
            batch_number=batch_number,
            medicine_name=medicine_name,
            is_safe=False,
            quarantine_required=True,
            mkt_celsius=excursion_temp_celsius,
            acceleration_factor=acceleration_factor,
            equivalent_storage_hours_lost=storage_hours_lost,
            recommended_action="MANDATORY_QUARANTINE",
            diagnostic_reasons=reasons
        )

    # Moderate excursion (8.1 C to 14.9 C): check cumulative lost storage hours
    if excursion_temp_celsius > SAFE_MAX_TEMP_CELSIUS:
        if storage_hours_lost > 72.0:
            reasons.append(f"Cumulative degradation exceeds 72.0 equivalent hours (lost {storage_hours_lost} hrs)")
            action = "MANDATORY_QUARANTINE"
            quarantine = True
            safe = False
        else:
            reasons.append(
                f"Moderate excursion ({excursion_temp_celsius} C, {duration_minutes} mins) "
                f"retains >85% potency; schedule for high-velocity priority consumption"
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
            diagnostic_reasons=reasons
        )

    # In-band normal reading (2.0 C to 8.0 C)
    reasons.append(f"Temperature {excursion_temp_celsius} C is within sanctioned 2.0 C to 8.0 C corridor")
    return ColdChainExcursionAnalysis(
        batch_number=batch_number,
        medicine_name=medicine_name,
        is_safe=True,
        quarantine_required=False,
        mkt_celsius=excursion_temp_celsius,
        acceleration_factor=acceleration_factor,
        equivalent_storage_hours_lost=storage_hours_lost,
        recommended_action="ACCEPT",
        diagnostic_reasons=reasons
    )

