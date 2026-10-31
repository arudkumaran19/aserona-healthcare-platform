"""Event-Driven Proactive Foresight & Continuous Simulation Engine (Phase 10).

Provides:
1. Real-time event handling:
   - BLE Cold-Chain Excursions -> dynamic in-transit rerouting or salvage.
   - EDI 856 ASN Pre-Advice Discrepancies -> preemptive deficit recalculation.
   - Sudden consumption spikes -> proactive safety stock buffer triggers.
2. Monte Carlo Stress-Testing Simulation:
   - Simulates supplier disruptions and demand surges to calculate P(Stockout)
     and quantify resilient contingency buffers.
"""

from __future__ import annotations

import math
import random
from enum import Enum
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


class ProactiveEventType(str, Enum):
    BLE_COLD_CHAIN_EXCURSION = "BLE_COLD_CHAIN_EXCURSION"
    EDI_856_ASN_DISCREPANCY = "EDI_856_ASN_DISCREPANCY"
    CONSUMPTION_VELOCITY_SPIKE = "CONSUMPTION_VELOCITY_SPIKE"


class ProactiveEvent(BaseModel):
    """External telemetry or interoperability event triggering autonomous foresight."""
    event_id: str
    event_type: ProactiveEventType
    source: str
    timestamp_utc: float
    payload: Dict[str, Any]


class ForesightAction(BaseModel):
    """Autonomous mitigation recommendation produced by foresight engine."""
    action_type: str
    urgency: Literal["CRITICAL_IMMEDIATE", "HIGH_PRIORITY", "MEDIUM_SCHEDULED"]
    title: str
    rationale: str
    suggested_manifest: Dict[str, Any] = Field(default_factory=dict)


class SimulationResult(BaseModel):
    """Outcome of Monte Carlo resilience stress-test on a supply line."""
    medicine_name: str
    facility_name: str
    iterations: int = 1000
    simulated_disruption_days: int
    probability_of_stockout: float = Field(..., ge=0.0, le=1.0)
    expected_unmet_demand_units: float
    recommended_contingency_buffer_units: int
    risk_level: Literal["CRITICAL", "ELEVATED", "MODERATE", "LOW"]


class ProactiveForesightEngine:
    """Evaluates telemetry events and executes stochastic supply simulations."""

    def evaluate_realtime_event(self, event: ProactiveEvent) -> Optional[ForesightAction]:
        """Translates external sensor/EDI signals into immediate operational actions."""
        # 1. Cold-Chain Excursion
        if event.event_type == ProactiveEventType.BLE_COLD_CHAIN_EXCURSION:
            temp_c = event.payload.get("current_temp_c", 12.5)
            max_temp_c = event.payload.get("max_threshold_c", 8.0)
            transit_id = event.payload.get("transit_id", "TR-001")
            medicine = event.payload.get("medicine_name", "Insulin Regular")

            delta = temp_c - max_temp_c
            return ForesightAction(
                action_type="EMERGENCY_COLD_CHAIN_SALVAGE",
                urgency="CRITICAL_IMMEDIATE",
                title=f"Cold-Chain Thermal Breach on Transit {transit_id}",
                rationale=(
                    f"Telemetry sensor reports temperature {temp_c:.1f}°C exceeding {max_temp_c:.1f}°C threshold (+{delta:.1f}°C). "
                    f"Reroute transit to nearest cold-storage node or trigger immediate salvage protocol."
                ),
                suggested_manifest={
                    "transit_id": transit_id,
                    "medicine_name": medicine,
                    "breach_temperature_c": temp_c,
                    "action": "RerouteToNearestDepot",
                },
            )

        # 2. EDI 856 ASN Pre-Advice Discrepancy
        if event.event_type == ProactiveEventType.EDI_856_ASN_DISCREPANCY:
            po_id = event.payload.get("po_id", "PO-1001")
            ordered_qty = event.payload.get("ordered_quantity", 1000)
            shipped_qty = event.payload.get("shipped_quantity", 600)
            shortage = ordered_qty - shipped_qty

            return ForesightAction(
                action_type="PREEMPTIVE_SHORTAGE_RECALCULATION",
                urgency="HIGH_PRIORITY",
                title=f"Supplier Pre-Advice Shortfall on {po_id}",
                rationale=(
                    f"Inbound EDI 856 ASN indicates supplier will deliver only {shipped_qty} of {ordered_qty} units "
                    f"(shortfall: {shortage} units). Recalculating facility cover trajectory prior to truck dock arrival."
                ),
                suggested_manifest={
                    "po_id": po_id,
                    "expected_shortfall": shortage,
                    "action": "TriggerSecondaryRedistributionSweep",
                },
            )

        # 3. Consumption Velocity Spike
        if event.event_type == ProactiveEventType.CONSUMPTION_VELOCITY_SPIKE:
            medicine = event.payload.get("medicine_name", "Paracetamol")
            facility = event.payload.get("facility_name", "Colombo General")
            spike_pct = event.payload.get("spike_percentage", 45.0)

            return ForesightAction(
                action_type="CONTINGENCY_BUFFER_ELEVATION",
                urgency="HIGH_PRIORITY",
                title=f"Consumption Burn-Rate Spike (+{spike_pct:.0f}%)",
                rationale=(
                    f"Ward dispense telemetry detected a {spike_pct:.0f}% burn-rate acceleration for {medicine} at {facility}. "
                    f"Elevate dynamic safety stock buffer to prevent premature stockout."
                ),
                suggested_manifest={
                    "medicine": medicine,
                    "facility": facility,
                    "recommended_buffer_increase_pct": spike_pct * 0.75,
                },
            )

        return None

    def run_monte_carlo_stress_test(
        self,
        medicine_name: str,
        facility_name: str,
        current_usable_stock: int,
        mean_daily_demand: float,
        demand_std_dev: float,
        disruption_duration_days: int = 14,
        iterations: int = 1000,
        random_seed: Optional[int] = 42,
    ) -> SimulationResult:
        """Runs Monte Carlo simulation of supply disruption with stochastic daily demand."""
        if random_seed is not None:
            random.seed(random_seed)

        stockout_count = 0
        total_unmet_demand = 0.0

        for _ in range(iterations):
            sim_stock = float(current_usable_stock)
            sim_unmet = 0.0

            for _day in range(disruption_duration_days):
                # Normal distribution bounded below at 0
                daily_draw = max(0.0, random.gauss(mean_daily_demand, demand_std_dev))
                if sim_stock >= daily_draw:
                    sim_stock -= daily_draw
                else:
                    unmet = daily_draw - sim_stock
                    sim_unmet += unmet
                    sim_stock = 0.0

            if sim_unmet > 0:
                stockout_count += 1
                total_unmet_demand += sim_unmet

        prob_stockout = stockout_count / iterations
        expected_unmet = total_unmet_demand / iterations

        # Recommended buffer: 95th percentile coverage (Mean + 1.65 * sigma * sqrt(days))
        recommended_buffer = int(math.ceil(1.65 * demand_std_dev * math.sqrt(disruption_duration_days)))

        if prob_stockout >= 0.5:
            risk = "CRITICAL"
        elif prob_stockout >= 0.2:
            risk = "ELEVATED"
        elif prob_stockout >= 0.05:
            risk = "MODERATE"
        else:
            risk = "LOW"

        return SimulationResult(
            medicine_name=medicine_name,
            facility_name=facility_name,
            iterations=iterations,
            simulated_disruption_days=disruption_duration_days,
            probability_of_stockout=round(prob_stockout, 3),
            expected_unmet_demand_units=round(expected_unmet, 1),
            recommended_contingency_buffer_units=recommended_buffer,
            risk_level=risk,
        )
