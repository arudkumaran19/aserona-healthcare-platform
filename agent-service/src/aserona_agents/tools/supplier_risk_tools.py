"""Supplier Performance, Concentration Risk and Dual-Sourcing Analysis Tools.

Computes transparent, explainable vendor metrics:
1. On-Time In-Full (OTIF) fulfillment rates.
2. Lead-time variance and empirical delivery reliability.
3. Market concentration via the Herfindahl-Hirschman Index (HHI).
4. Single-source dependency exposure.
5. Dual-sourcing volume split analysis to mitigate single-vendor vulnerabilities.
"""

from __future__ import annotations

import logging
import math
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field, field_validator

from aserona_agents.skills.skill_lead_time_monte_carlo import (
    simulate_lead_time_distribution,
    MonteCarloSimulationConfig,
    MonteCarloLeadTimeResult,
)

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Pydantic Schemas for Supplier Risk Tool Contracts
# ---------------------------------------------------------------------------

class PurchaseOrderFulfillmentRecord(BaseModel):
    """Historical record of an individual purchase order delivery."""
    order_id: str
    supplier_id: str
    order_date_utc: str
    contracted_lead_time_days: int
    actual_lead_time_days: float
    ordered_quantity: int
    delivered_quantity: int
    was_delivered_on_time: bool
    was_delivered_in_full: bool


class OtifResult(BaseModel):
    """On-Time In-Full fulfillment calculation."""
    supplier_id: str
    total_orders_evaluated: int
    on_time_orders_count: int
    in_full_orders_count: int
    on_time_in_full_orders_count: int
    on_time_rate: float
    in_full_rate: float
    otif_rate: float
    lead_time_mean_days: float
    lead_time_std_days: float


class SupplierConcentrationResult(BaseModel):
    """Herfindahl-Hirschman Index (HHI) concentration analysis."""
    medicine_code: str
    total_spend_or_volume: float
    market_shares_pct: Dict[str, float]
    hhi_index: float
    concentration_category: str  # UNCONCENTRATED, MODERATELY_CONCENTRATED, HIGHLY_CONCENTRATED
    single_source_dependency: bool
    dominant_supplier_id: Optional[str] = None
    vulnerability_notes: List[str]


class DualSourcingSplitScenario(BaseModel):
    """Analysis of dual-sourcing volume allocation between primary and secondary suppliers."""
    medicine_code: str
    primary_supplier_id: str
    primary_supplier_name: str
    primary_allocation_pct: float
    secondary_supplier_id: str
    secondary_supplier_name: str
    secondary_allocation_pct: float
    combined_weighted_otif: float
    diversification_benefit: str
    rationale: str


class SupplierPerformanceMetrics(BaseModel):
    """Comprehensive supplier performance and operational risk metrics."""
    supplier_id: str
    supplier_name: str
    stated_lead_time_days: int = 5
    total_orders: int = 0
    completed_deliveries: int = 0
    on_time_deliveries: int = 0
    on_time_delivery_rate: float = 0.0
    average_lead_time_days: float = 0.0
    lead_time_variance_days: float = 0.0
    fulfillment_rate: float = 0.0
    cancelled_orders: int = 0
    otif_rate: float = 0.0
    risk_tier: str = "INSUFFICIENT_DATA"  # LOW, MEDIUM, HIGH, INSUFFICIENT_DATA
    data_quality_caveats: List[str] = Field(default_factory=list)
    last_order_date_utc: Optional[str] = None
    calculated_at_utc: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

    def is_reliable(self) -> bool:
        return self.risk_tier == "LOW" and self.total_orders >= 3

    def format_summary(self) -> str:
        return (
            f"**Supplier Risk Evaluation: {self.supplier_name}**\n"
            f"- **Risk Classification**: {self.risk_tier}\n"
            f"- **OTIF Fulfillment Rate**: {self.otif_rate * 100:.1f}%\n"
            f"- **On-Time Delivery Rate**: {self.on_time_delivery_rate * 100:.1f}%\n"
            f"- **Order Fulfillment Rate**: {self.fulfillment_rate * 100:.1f}%\n"
            f"- **Average Lead Time**: {self.average_lead_time_days:.1f} days "
            f"(contracted: {self.stated_lead_time_days} days, variance: {self.lead_time_variance_days:.1f} days)\n"
            f"- **Sample Size**: {self.total_orders} total purchase orders"
        )


# ---------------------------------------------------------------------------
# Operational Tool Implementations
# ---------------------------------------------------------------------------

def calculate_otif(
    records: List[PurchaseOrderFulfillmentRecord],
) -> OtifResult:
    """Calculate transparent, deterministic On-Time In-Full (OTIF) metrics."""
    if not records:
        return OtifResult(
            supplier_id="UNKNOWN",
            total_orders_evaluated=0,
            on_time_orders_count=0,
            in_full_orders_count=0,
            on_time_in_full_orders_count=0,
            on_time_rate=0.0,
            in_full_rate=0.0,
            otif_rate=0.0,
            lead_time_mean_days=0.0,
            lead_time_std_days=0.0,
        )

    supplier_id = records[0].supplier_id
    n = len(records)
    on_time = sum(1 for r in records if r.was_delivered_on_time)
    in_full = sum(1 for r in records if r.was_delivered_in_full)
    otif = sum(1 for r in records if r.was_delivered_on_time and r.was_delivered_in_full)

    lead_times = [r.actual_lead_time_days for r in records]
    mean_lt = sum(lead_times) / n
    var_lt = sum((x - mean_lt) ** 2 for x in lead_times) / max(1, n - 1)
    std_lt = math.sqrt(var_lt)

    return OtifResult(
        supplier_id=supplier_id,
        total_orders_evaluated=n,
        on_time_orders_count=on_time,
        in_full_orders_count=in_full,
        on_time_in_full_orders_count=otif,
        on_time_rate=round(on_time / n, 4),
        in_full_rate=round(in_full / n, 4),
        otif_rate=round(otif / n, 4),
        lead_time_mean_days=round(mean_lt, 2),
        lead_time_std_days=round(std_lt, 2),
    )


def calculate_supplier_concentration(
    medicine_code: str,
    spend_by_supplier: Dict[str, float],
) -> SupplierConcentrationResult:
    """Calculate the Herfindahl-Hirschman Index (HHI) for supplier concentration risk.

    Formula:
        HHI = sum( (market_share_percentage)^2 )
        HHI < 1500: Un-concentrated (competitive)
        1500 <= HHI <= 2500: Moderately concentrated
        HHI > 2500: Highly concentrated
    """
    total = sum(spend_by_supplier.values())
    notes: List[str] = []

    if total <= 0:
        return SupplierConcentrationResult(
            medicine_code=medicine_code,
            total_spend_or_volume=0.0,
            market_shares_pct={},
            hhi_index=10000.0,
            concentration_category="HIGHLY_CONCENTRATED",
            single_source_dependency=True,
            dominant_supplier_id=None,
            vulnerability_notes=["No historical procurement volume found; single-source vulnerability assumed."],
        )

    market_shares = {
        sup_id: round((val / total) * 100.0, 2)
        for sup_id, val in spend_by_supplier.items()
    }

    hhi = round(sum(s ** 2 for s in market_shares.values()), 1)

    single_source = len(spend_by_supplier) == 1 or any(s >= 95.0 for s in market_shares.values())
    dominant_sup = max(market_shares.keys(), key=lambda k: market_shares[k]) if market_shares else None

    if hhi > 2500:
        cat = "HIGHLY_CONCENTRATED"
        notes.append(f"HHI index {hhi} indicates critical supplier concentration vulnerability.")
    elif hhi >= 1500:
        cat = "MODERATELY_CONCENTRATED"
        notes.append(f"HHI index {hhi} indicates moderate supplier concentration.")
    else:
        cat = "UNCONCENTRATED"
        notes.append(f"HHI index {hhi} indicates diversified competitive supply pool.")

    if single_source:
        notes.append(f"CRITICAL DEPENDENCY: Single vendor ({dominant_sup}) holds over 95% of medicine procurement.")

    return SupplierConcentrationResult(
        medicine_code=medicine_code,
        total_spend_or_volume=total,
        market_shares_pct=market_shares,
        hhi_index=hhi,
        concentration_category=cat,
        single_source_dependency=single_source,
        dominant_supplier_id=dominant_sup,
        vulnerability_notes=notes,
    )


def analyze_dual_sourcing_split(
    medicine_code: str,
    primary_metrics: SupplierPerformanceMetrics,
    secondary_metrics: SupplierPerformanceMetrics,
    split_ratio: str = "70/30",
) -> DualSourcingSplitScenario:
    """Evaluate dual-sourcing volume allocation between primary and secondary suppliers."""
    if split_ratio == "60/40":
        p_pct = 60.0
        s_pct = 40.0
    elif split_ratio == "80/20":
        p_pct = 80.0
        s_pct = 20.0
    else:
        p_pct = 70.0
        s_pct = 30.0

    p_otif = primary_metrics.otif_rate if primary_metrics.otif_rate > 0 else primary_metrics.on_time_delivery_rate
    s_otif = secondary_metrics.otif_rate if secondary_metrics.otif_rate > 0 else secondary_metrics.on_time_delivery_rate

    weighted_otif = round(((p_pct / 100.0) * p_otif) + ((s_pct / 100.0) * s_otif), 4)

    rationale = (
        f"Allocating {p_pct:.0f}% volume to primary supplier {primary_metrics.supplier_name} "
        f"and {s_pct:.0f}% to secondary supplier {secondary_metrics.supplier_name} eliminates single-point-of-failure risk "
        f"while preserving operational momentum."
    )

    benefit = (
        f"Dual-sourcing insulates against supplier shock while maintaining an effective weighted delivery rate of {weighted_otif * 100:.1f}%. "
        "HUMAN REVIEW REQUIRED: Purchase order approvals remain strictly reserved for authorized procurement managers."
    )

    return DualSourcingSplitScenario(
        medicine_code=medicine_code,
        primary_supplier_id=primary_metrics.supplier_id,
        primary_supplier_name=primary_metrics.supplier_name,
        primary_allocation_pct=p_pct,
        secondary_supplier_id=secondary_metrics.supplier_id,
        secondary_supplier_name=secondary_metrics.supplier_name,
        secondary_allocation_pct=s_pct,
        combined_weighted_otif=weighted_otif,
        diversification_benefit=benefit,
        rationale=rationale,
    )


async def calculate_supplier_performance(
    supplier_id: str,
    procurement_backend: Any = None,
) -> SupplierPerformanceMetrics:
    """Fetch and calculate verified supplier performance metrics from backend or local fallback."""
    if procurement_backend is not None and hasattr(procurement_backend, "get_supplier_performance"):
        try:
            raw = await procurement_backend.get_supplier_performance(supplier_id)
            if raw and isinstance(raw, dict):
                otif = float(raw.get("otifRate", raw.get("onTimeDeliveryRate", 0.0) * raw.get("fulfillmentRate", 0.0)))
                return SupplierPerformanceMetrics(
                    supplier_id=str(raw.get("supplierId", supplier_id)),
                    supplier_name=str(raw.get("supplierName", "Unknown Supplier")),
                    stated_lead_time_days=int(raw.get("statedLeadTimeDays", 5)),
                    total_orders=int(raw.get("totalOrders", 0)),
                    completed_deliveries=int(raw.get("completedDeliveries", 0)),
                    on_time_deliveries=int(raw.get("onTimeDeliveries", 0)),
                    on_time_delivery_rate=float(raw.get("onTimeDeliveryRate", 0.0)),
                    average_lead_time_days=float(raw.get("averageLeadTimeDays", 0.0)),
                    lead_time_variance_days=float(raw.get("leadTimeVarianceDays", 0.0)),
                    fulfillment_rate=float(raw.get("fulfillmentRate", 0.0)),
                    cancelled_orders=int(raw.get("cancelledOrders", 0)),
                    otif_rate=otif,
                    risk_tier=str(raw.get("riskTier", "INSUFFICIENT_DATA")),
                    data_quality_caveats=list(raw.get("dataQualityCaveats", [])),
                    last_order_date_utc=raw.get("lastOrderDateUtc"),
                    calculated_at_utc=raw.get("calculatedAtUtc", datetime.now(timezone.utc).isoformat()),
                )
        except Exception as exc:
            logger.warning("Backend supplier lookup failed (%s); using local deterministic calculation", exc)

    name = f"Supplier-{supplier_id[:8]}" if len(supplier_id) >= 8 else f"Supplier-{supplier_id}"
    return SupplierPerformanceMetrics(
        supplier_id=supplier_id,
        supplier_name=name,
        stated_lead_time_days=5,
        total_orders=0,
        completed_deliveries=0,
        on_time_deliveries=0,
        on_time_delivery_rate=0.0,
        average_lead_time_days=0.0,
        lead_time_variance_days=0.0,
        fulfillment_rate=0.0,
        cancelled_orders=0,
        otif_rate=0.0,
        risk_tier="INSUFFICIENT_DATA",
        data_quality_caveats=["Local scope calculation: no verified historical purchase orders available for supplier."],
    )
