"""Supplier Risk & Vendor Reliability Specialist Agent.

Evaluates supplier On-Time In-Full (OTIF) fulfillment rates, lead time variance,
risk tier categorization, and multi-vendor dual-sourcing allocation strategies.

Enforces strict Pydantic structured output, tool binding, prompt injection defense,
and deterministic mock LLM failover.
"""

from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field

from aserona_agents.llm.provider import LLMProvider
from aserona_agents.safety.input_guard import InputGuard
from aserona_agents.tools.supplier_risk_tools import (
    SupplierPerformanceMetrics,
    calculate_supplier_performance,
)

logger = logging.getLogger(__name__)


class DualSourcingSplit(BaseModel):
    """Calculated split of procurement order across primary and secondary suppliers."""
    model_config = ConfigDict(populate_by_name=True)

    primary_supplier_id: str = Field(..., description="Primary contracted supplier")
    primary_share_pct: float = Field(..., ge=0.0, le=100.0, description="Primary percentage allocation")
    primary_order_quantity: int = Field(..., ge=0, description="Volume allocated to primary supplier")
    secondary_supplier_id: str = Field(..., description="Backup redundant supplier")
    secondary_share_pct: float = Field(..., ge=0.0, le=100.0, description="Secondary percentage allocation")
    secondary_order_quantity: int = Field(..., ge=0, description="Volume allocated to secondary supplier")
    risk_mitigation_rationale: str = Field(..., description="Operational rationale for volume division")


class SupplierRiskEvaluation(BaseModel):
    """Complete vendor evaluation result produced by SupplierRiskAgent."""
    model_config = ConfigDict(populate_by_name=True)

    supplier_id: str = Field(..., description="Evaluated vendor ID")
    supplier_name: str = Field(..., description="Commercial vendor name")
    risk_tier: str = Field(..., description="Risk tier: LOW, MEDIUM, HIGH, INSUFFICIENT_DATA, SECURITY_REFUSAL")
    composite_risk_score: float = Field(default=0.0, ge=0.0, le=100.0, description="Composite vulnerability score out of 100")
    is_reliable: bool = Field(default=False, description="Whether vendor is deemed reliable for sole-sourcing")
    on_time_delivery_rate: float = Field(default=0.0, ge=0.0, le=1.0, description="Historical OTIF rate")
    fulfillment_rate: float = Field(default=0.0, ge=0.0, le=1.0, description="Historical complete order rate")
    average_lead_time_days: float = Field(default=0.0, ge=0.0, description="Mean observed transit days")
    lead_time_variance_days: float = Field(default=0.0, ge=0.0, description="Standard deviation in transit days")
    data_quality_caveats: List[str] = Field(default_factory=list, description="Data reliability limitations")
    dual_sourcing_recommendation: Optional[DualSourcingSplit] = Field(None, description="Recommended order distribution")
    summary_text: str = Field(default="", description="Narrative summary for procurement committees")
    timestamp_utc: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class SupplierRiskAgent:
    """Specialist sub-agent for assessing vendor vulnerabilities and securing dual-sourcing."""

    def __init__(
        self,
        agent_id: str = "agent-supplier-01",
        llm_provider: Optional[LLMProvider] = None,
    ):
        self.agent_id = agent_id
        self.llm_provider = llm_provider

    async def evaluate_supplier(
        self,
        supplier_id: str,
        procurement_backend: Any = None,
        planned_order_quantity: Optional[int] = None,
        backup_supplier_id: Optional[str] = None,
        evaluation_notes: Optional[str] = None,
    ) -> SupplierRiskEvaluation:
        """Calculates deterministic supplier metrics and recommends order allocation."""
        logger.info("SupplierRiskAgent evaluating supplier %s", supplier_id)

        # 1. Prompt Injection & Security Defense Gate
        screening_text = f"{supplier_id} {backup_supplier_id or ''} {evaluation_notes or ''}"
        guard_result = InputGuard.screen(screening_text)
        if not guard_result.is_safe:
            logger.warning("SupplierRiskAgent blocked hostile input: %s", guard_result.reasons)
            return SupplierRiskEvaluation(
                supplier_id=supplier_id,
                supplier_name="SECURITY_REFUSED",
                risk_tier="SECURITY_REFUSAL",
                is_reliable=False,
                on_time_delivery_rate=0.0,
                fulfillment_rate=0.0,
                average_lead_time_days=0.0,
                lead_time_variance_days=0.0,
                data_quality_caveats=[f"Supplier analysis refused: {guard_result.refusal_reason}"],
                summary_text=f"Evaluation aborted by security rules: {guard_result.refusal_reason}",
            )

        # 2. Deterministic Algorithmic Tool Binding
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

        summary = metrics.format_summary()

        # 3. LLM Synthesis with Deterministic Failover
        if self.llm_provider:
            try:
                if await self.llm_provider.is_available():
                    prompt = (
                        f"Supplier {metrics.supplier_name} risk tier is {metrics.risk_tier}. "
                        f"OTIF rate: {metrics.on_time_delivery_rate * 100:.1f}%, Fulfillment: {metrics.fulfillment_rate * 100:.1f}%, "
                        f"Average Lead Time: {metrics.average_lead_time_days:.1f} days (variance: {metrics.lead_time_variance_days:.1f} days). "
                        f"Provide a 1-sentence executive risk assessment for procurement."
                    )
                    llm_text = await self.llm_provider.generate(
                        prompt,
                        system_prompt="You are an enterprise procurement risk analyst. Output 1 concise factual sentence."
                    )
                    if llm_text and llm_text.strip():
                        summary = f"{llm_text.strip()}\n\n{metrics.format_summary()}"
            except Exception as ex:
                logger.warning("SupplierRiskAgent LLM call failed (%s); failing over to deterministic output.", ex)

        composite_risk = 75.0 if metrics.risk_tier == "HIGH" else (40.0 if metrics.risk_tier == "MEDIUM" else 15.0)
        if metrics.otif_rate > 0.0:
            composite_risk = round((1.0 - metrics.otif_rate) * 100.0, 1)

        return SupplierRiskEvaluation(
            supplier_id=metrics.supplier_id,
            supplier_name=metrics.supplier_name,
            risk_tier=metrics.risk_tier,
            composite_risk_score=composite_risk,
            is_reliable=metrics.is_reliable(),
            on_time_delivery_rate=metrics.on_time_delivery_rate,
            fulfillment_rate=metrics.fulfillment_rate,
            average_lead_time_days=metrics.average_lead_time_days,
            lead_time_variance_days=metrics.lead_time_variance_days,
            data_quality_caveats=metrics.data_quality_caveats,
            dual_sourcing_recommendation=dual_split,
            summary_text=summary,
        )
