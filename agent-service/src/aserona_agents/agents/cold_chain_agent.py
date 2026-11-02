"""Cold Chain & Thermal Telemetry Specialist Agent.

Evaluates temperature sensors, Mean Kinetic Temperature (MKT), and Arrhenius
kinetics to recommend automated quarantine or expedited priority burn of thermosensitive
pharmaceuticals (vaccines, biologics, insulins).

Enforces strict Pydantic structured output, tool binding, prompt injection defense,
and deterministic mock LLM failover within non-clinical logistics boundaries.
"""

from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field

from aserona_agents.llm.provider import LLMProvider, MockLLMProvider
from aserona_agents.safety.input_guard import InputGuard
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


class ColdChainAssessment(BaseModel):
    """Structured assessment result produced by ColdChainAgent."""
    model_config = ConfigDict(populate_by_name=True)

    batch_number: str = Field(..., description="Batch identifier under surveillance")
    medicine_name: str = Field(default="Thermosensitive Biologic", description="Name of medicine")
    facility_id: str = Field(..., description="Location of physical inventory")
    total_telemetry_points: int = Field(default=0, ge=0, description="Total sensor readings analyzed")
    mean_kinetic_temperature_c: float = Field(..., description="Calculated Mean Kinetic Temperature")
    status: str = Field(..., description="Classification: NORMAL, PRIORITY_CONSUMPTION, MANDATORY_QUARANTINE, INVESTIGATE, SECURITY_REFUSAL")
    action: str = Field(..., description="Action: ACCEPT, PRIORITY_CONSUMPTION, MANDATORY_QUARANTINE, INVESTIGATE")
    reasoning: str = Field(..., description="Logistical rationale for disposition")
    acceleration_factor: float = Field(default=1.0, ge=0.0, description="Arrhenius degradation multiplier")
    equivalent_hours_lost: float = Field(default=0.0, ge=0.0, description="Equivalent standard storage hours lost")
    evidence: List[Dict[str, Any]] = Field(default_factory=list, description="Sensor summaries and kinetics evidence")
    timestamp_utc: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    non_clinical_disclaimer: str = Field(default=COLD_CHAIN_NON_CLINICAL_DISCLAIMER)


class ColdChainAgent:
    """Specialist sub-agent for continuous cold-chain telemetry monitoring."""

    def __init__(
        self,
        agent_id: str = "agent-coldchain-01",
        llm_provider: Optional[LLMProvider] = None,
    ):
        self.agent_id = agent_id
        self.llm_provider = llm_provider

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

        # 1. Prompt Injection & Security Defense Gate
        screening_text = f"{batch_number} {facility_id} {medicine_name}"
        guard_result = InputGuard.screen(screening_text)
        if not guard_result.is_safe:
            logger.warning("ColdChainAgent blocked hostile input: %s", guard_result.reasons)
            return ColdChainAssessment(
                batch_number=batch_number,
                medicine_name=medicine_name,
                facility_id=facility_id,
                total_telemetry_points=len(readings_celsius),
                mean_kinetic_temperature_c=4.0,
                status="SECURITY_REFUSAL",
                action="INVESTIGATE",
                reasoning=f"Request refused by security screening: {guard_result.refusal_reason}",
                acceleration_factor=1.0,
                equivalent_hours_lost=0.0,
                evidence=[{"type": "security_flag", "reasons": guard_result.reasons}],
            )

        # 2. Telemetry validation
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

        # 3. Deterministic Algorithmic Tool Binding
        summary: ThermalReadingSummary = summarize_thermal_telemetry(
            temperature_readings_celsius=readings_celsius,
            sample_interval_minutes=sample_interval_minutes,
        )

        worst_temp = (
            summary.max_temp_celsius
            if abs(summary.max_temp_celsius - 4.0) >= abs(summary.min_temp_celsius - 4.0)
            else summary.min_temp_celsius
        )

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
        deterministic_reasoning = (
            "; ".join(analysis.diagnostic_reasons)
            if analysis.diagnostic_reasons
            else "Telemetry within normal GDP limits."
        )

        # 4. LLM Synthesis with Deterministic Failover
        final_reasoning = deterministic_reasoning
        if self.llm_provider:
            try:
                if await self.llm_provider.is_available():
                    prompt = (
                        f"Summarize cold chain status for {medicine_name} batch {batch_number}: "
                        f"MKT={summary.mkt_celsius}C, Acceleration={analysis.acceleration_factor}x, "
                        f"Hours Lost={analysis.equivalent_storage_hours_lost}h, Recommended Action={analysis.recommended_action}."
                    )
                    llm_output = await self.llm_provider.generate(
                        prompt,
                        system_prompt="You are a clinical logistics agent. Output 1 factual sentence under non-clinical boundaries."
                    )
                    if llm_output and llm_output.strip():
                        final_reasoning = f"{llm_output.strip()} ({deterministic_reasoning})"
            except Exception as ex:
                logger.warning("ColdChainAgent LLM call failed (%s); failing over to deterministic output.", ex)
                final_reasoning = deterministic_reasoning

        return ColdChainAssessment(
            batch_number=batch_number,
            medicine_name=medicine_name,
            facility_id=facility_id,
            total_telemetry_points=summary.total_readings,
            mean_kinetic_temperature_c=summary.mkt_celsius,
            status=status,
            action=analysis.recommended_action,
            reasoning=final_reasoning,
            acceleration_factor=analysis.acceleration_factor,
            equivalent_hours_lost=analysis.equivalent_storage_hours_lost,
            evidence=evidence,
        )
