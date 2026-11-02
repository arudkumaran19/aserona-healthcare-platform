"""Cold Chain & Thermal Telemetry Specialist Agent.

Evaluates temperature sensors, Mean Kinetic Temperature (MKT), and Arrhenius
kinetics to recommend automated quarantine or expedited release of thermosensitive
pharmaceuticals (vaccines, biologics, insulins).

Operates within non-clinical logistics boundaries: produces containment advisories
and quarantine actions, subject to final Quality Assurance inspection.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from aserona_agents.tools.cold_chain_tools import (
    ColdChainExcursionAnalysis,
    ThermalReadingSummary,
    calculate_mean_kinetic_temperature,
    evaluate_thermal_excursion,
    summarize_thermal_telemetry,
)

logger = logging.getLogger(__name__)

COLD_CHAIN_NON_CLINICAL_DISCLAIMER = (
    "Aserona thermal analytics provide physical telemetry interpretation and logistical risk containment only. "
    "Advisory outputs and quarantine tags do not constitute clinical drug efficacy determination. "
    "Formal batch disposition requires licensed Quality Control (QC) or Pharmacist review."
)


@dataclass
class ColdChainAssessment:
    """Structured assessment result produced by ColdChainAgent."""
    batch_number: str
    medicine_name: str
    facility_id: str
    total_telemetry_points: int
    mean_kinetic_temperature_c: float
    status: str  # NORMAL, PRIORITY_CONSUMPTION, MANDATORY_QUARANTINE, INVESTIGATE
    action: str  # ACCEPT, PRIORITY_CONSUMPTION, MANDATORY_QUARANTINE, INVESTIGATE
    reasoning: str
    acceleration_factor: float
    equivalent_hours_lost: float
    evidence: List[Dict[str, Any]] = field(default_factory=list)
    timestamp_utc: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    non_clinical_disclaimer: str = COLD_CHAIN_NON_CLINICAL_DISCLAIMER


class ColdChainAgent:
    """Specialist sub-agent for continuous cold-chain telemetry monitoring."""

    def __init__(self, agent_id: str = "agent-coldchain-01"):
        self.agent_id = agent_id

    async def evaluate_batch(
        self,
        batch_number: str,
        facility_id: str,
        readings_celsius: List[float],
        medicine_name: str = "Thermosensitive Biologic",
        sample_interval_minutes: int = 5,
        activation_energy_kj_mol: float = 83.14,
    ) -> ColdChainAssessment:
        """Evaluates batch telemetry and determines containment or release status."""
        logger.info(
            "ColdChainAgent evaluating batch %s at facility %s with %d readings",
            batch_number,
            facility_id,
            len(readings_celsius),
        )

        if not readings_celsius:
            return ColdChainAssessment(
                batch_number=batch_number,
                medicine_name=medicine_name,
                facility_id=facility_id,
                total_telemetry_points=0,
                mean_kinetic_temperature_c=4.0,
                status="NO_DATA",
                action="INVESTIGATE",
                reasoning="Telemetry stream empty. Sensor connectivity must be verified.",
                acceleration_factor=1.0,
                equivalent_hours_lost=0.0,
                evidence=[{"type": "telemetry_gap", "message": "No sensor readings provided"}],
            )

        summary: ThermalReadingSummary = summarize_thermal_telemetry(
            temperature_readings_celsius=readings_celsius,
            sample_interval_minutes=sample_interval_minutes,
        )

        # Detect the worst excursion temperature
        worst_temp = summary.max_temp_celsius if abs(summary.max_temp_celsius - 4.0) >= abs(summary.min_temp_celsius - 4.0) else summary.min_temp_celsius

        analysis: ColdChainExcursionAnalysis = evaluate_thermal_excursion(
            batch_number=batch_number,
            medicine_name=medicine_name,
            excursion_temp_celsius=worst_temp,
            duration_minutes=summary.excursion_minutes,
            activation_energy_kj_mol=activation_energy_kj_mol,
        )

        evidence = [
            {
                "type": "telemetry_summary",
                "min_c": summary.min_temp_celsius,
                "max_c": summary.max_temp_celsius,
                "mean_c": summary.mean_temp_celsius,
                "mkt_c": summary.mkt_celsius,
                "excursion_readings_count": summary.excursion_readings_count,
                "excursion_minutes": summary.excursion_minutes,
            },
            {
                "type": "arrhenius_kinetics",
                "acceleration_factor": analysis.acceleration_factor,
                "hours_lost": analysis.equivalent_storage_hours_lost,
                "quarantine_required": analysis.quarantine_required,
                "regulatory_framework": analysis.regulatory_framework,
            },
        ]

        status = "NORMAL" if analysis.is_safe else analysis.recommended_action
        reasoning = "; ".join(analysis.diagnostic_reasons) if analysis.diagnostic_reasons else "Telemetry within normal GDP limits."

        return ColdChainAssessment(
            batch_number=batch_number,
            medicine_name=medicine_name,
            facility_id=facility_id,
            total_telemetry_points=summary.total_readings,
            mean_kinetic_temperature_c=summary.mkt_celsius,
            status=status,
            action=analysis.recommended_action,
            reasoning=reasoning,
            acceleration_factor=analysis.acceleration_factor,
            equivalent_hours_lost=analysis.equivalent_storage_hours_lost,
            evidence=evidence,
        )
