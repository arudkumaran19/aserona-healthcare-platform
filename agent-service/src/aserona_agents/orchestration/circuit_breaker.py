"""Deterministic Algorithmic Circuit Breaker for Aserona Agentic AI (Phase 10).

When specialist LLM reasoning nodes fail, time out, or produce invalid schema outputs,
this circuit breaker deterministically computes safe operational plans without LLM dependency.
"""

from __future__ import annotations

import logging
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field

logger = logging.getLogger("aserona_agents.circuit_breaker")


class CircuitBreakerStatus(BaseModel):
    """Execution status when circuit breaker engages."""
    is_tripped: bool = Field(..., description="True if fallback logic was invoked")
    trigger_reason: str = Field(..., description="Why fallback was triggered")
    deterministic_fallback_applied: bool = True
    safe_manifest: Dict[str, Any] = Field(default_factory=dict)


class AlgorithmicCircuitBreaker:
    """Provides pure deterministic calculation fallback for critical supply decisions."""

    @staticmethod
    def compute_deterministic_shortage_fallback(
        medicine_name: str,
        facility_name: str,
        usable_stock: int,
        daily_consumption: float,
        safety_threshold: int = 100,
        trigger_reason: str = "LLM specialist timeout or schema critique failure",
    ) -> CircuitBreakerStatus:
        """Computes deterministic safety calculations using standard operations research formulas."""
        logger.warning(
            f"[CircuitBreaker] Tripped for {medicine_name} at {facility_name}. "
            f"Reason: {trigger_reason}"
        )

        daily_rate = max(0.1, daily_consumption)
        days_of_supply = round(usable_stock / daily_rate, 1)
        projected_deficit = max(0, safety_threshold - usable_stock)

        # Standard deterministic replenishment heuristic (Order Up to Max)
        reorder_quantity = projected_deficit + int(daily_rate * 14)  # 14 days contingency

        safe_manifest = {
            "is_deterministic_fallback": True,
            "medicine_name": medicine_name,
            "facility_name": facility_name,
            "usable_stock": usable_stock,
            "daily_consumption_rate": daily_rate,
            "days_of_supply_remaining": days_of_supply,
            "projected_deficit_units": projected_deficit,
            "recommended_order_quantity": reorder_quantity,
            "strategy": "Deterministic Emergency Reorder",
            "requires_human_approval": True,
            "governance_note": (
                "Algorithmic circuit breaker triggered: Deterministic formula applied. "
                "Human authorization mandatory before PO generation."
            ),
        }

        return CircuitBreakerStatus(
            is_tripped=True,
            trigger_reason=trigger_reason,
            deterministic_fallback_applied=True,
            safe_manifest=safe_manifest,
        )

