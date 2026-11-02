"""Supplier Risk & Vendor Reliability Specialist Agent.

Evaluates supplier On-Time In-Full (OTIF) fulfillment rates, lead time variance,
risk tier categorization, and multi-vendor dual-sourcing allocation strategies.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from aserona_agents.tools.supplier_risk_tools import (
    SupplierPerformanceMetrics,
    calculate_supplier_performance,
)

logger = logging.getLogger(__name__)


@dataclass
class DualSourcingSplit:
    """Calculated split of procurement order across primary and secondary suppliers."""
    primary_supplier_id: str
    primary_share_pct: float
    primary_order_quantity: int
    secondary_supplier_id: str
    secondary_share_pct: float
    secondary_order_quantity: int
    risk_mitigation_rationale: str


@dataclass
class SupplierRiskEvaluation:
    """Complete vendor evaluation result produced by SupplierRiskAgent."""
    supplier_id: str
    supplier_name: str
    risk_tier: str
    is_reliable: bool
    on_time_delivery_rate: float
    fulfillment_rate: float
    average_lead_time_days: float
    lead_time_variance_days: float
    data_quality_caveats: List[str] = field(default_factory=list)
    dual_sourcing_recommendation: Optional[DualSourcingSplit] = None
    summary_text: str = ""
    timestamp_utc: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class SupplierRiskAgent:
    """Specialist sub-agent for assessing vendor vulnerabilities and securing dual-sourcing."""

    def __init__(self, agent_id: str = "agent-supplier-01"):
        self.agent_id = agent_id

    async def evaluate_supplier(
        self,
        supplier_id: str,
        procurement_backend: Any = None,
        planned_order_quantity: Optional[int] = None,
        backup_supplier_id: Optional[str] = None,
    ) -> SupplierRiskEvaluation:
        """Calculates deterministic supplier metrics and recommends order allocation."""
        logger.info("SupplierRiskAgent evaluating supplier %s", supplier_id)

        metrics: SupplierPerformanceMetrics = await calculate_supplier_performance(
            supplier_id=supplier_id,
            procurement_backend=procurement_backend,
        )

        dual_split = None
        if planned_order_quantity and planned_order_quantity > 0 and backup_supplier_id:
            # Dual-sourcing split logic based on risk tier
            if metrics.risk_tier == "HIGH":
                prim_share = 0.40
                sec_share = 0.60
                rationale = "High vendor volatility detected. Major volume diverted to secondary backup supplier."
            elif metrics.risk_tier == "MEDIUM":
                prim_share = 0.70
                sec_share = 0.30
                rationale = "Moderate vendor risk. 30% safety volume allocated to secondary backup supplier."
            else:
                prim_share = 0.85
                sec_share = 0.15
                rationale = "Vendor is reliable. Standard 15% secondary sourcing maintained for continuity."

            prim_qty = int(round(planned_order_quantity * prim_share))
            sec_qty = planned_order_quantity - prim_qty

            dual_split = DualSourcingSplit(
                primary_supplier_id=supplier_id,
                primary_share_pct=prim_share * 100.0,
                primary_order_quantity=prim_qty,
                secondary_supplier_id=backup_supplier_id,
                secondary_share_pct=sec_share * 100.0,
                secondary_order_quantity=sec_qty,
                risk_mitigation_rationale=rationale,
            )

        return SupplierRiskEvaluation(
            supplier_id=metrics.supplier_id,
            supplier_name=metrics.supplier_name,
            risk_tier=metrics.risk_tier,
            is_reliable=metrics.is_reliable(),
            on_time_delivery_rate=metrics.on_time_delivery_rate,
            fulfillment_rate=metrics.fulfillment_rate,
            average_lead_time_days=metrics.average_lead_time_days,
            lead_time_variance_days=metrics.lead_time_variance_days,
            data_quality_caveats=metrics.data_quality_caveats,
            dual_sourcing_recommendation=dual_split,
            summary_text=metrics.format_summary(),
        )

