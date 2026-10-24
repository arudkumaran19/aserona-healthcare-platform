"""Supplier Performance and Risk Analysis Tools.

Computes and synthesizes deterministic supplier reliability metrics,
on-time delivery rates, lead-time variance, order fulfillment completeness,
and data freshness caveats for the Aserona Procurement specialist and Coordinator.
"""

from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field

logger = logging.getLogger(__name__)


class SupplierPerformanceMetrics(BaseModel):
    """Deterministic supplier performance metrics and evidence."""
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
    risk_tier: str = "INSUFFICIENT_DATA"  # LOW, MEDIUM, HIGH, INSUFFICIENT_DATA
    data_quality_caveats: List[str] = Field(default_factory=list)
    last_order_date_utc: Optional[str] = None
    calculated_at_utc: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

    def is_reliable(self) -> bool:
        """Vendor is deemed reliable if risk_tier is LOW and sample size is sufficient."""
        return self.risk_tier == "LOW" and self.total_orders >= 3

    def format_summary(self) -> str:
        """Human-readable executive summary of supplier risk metrics."""
        status_line = (
            f"**Supplier Risk Evaluation: {self.supplier_name}**\n"
            f"- **Risk Classification**: {self.risk_tier}\n"
            f"- **On-Time Delivery Rate**: {self.on_time_delivery_rate * 100:.1f}% "
            f"({self.on_time_deliveries}/{self.completed_deliveries} delivered on time)\n"
            f"- **Order Fulfillment Rate**: {self.fulfillment_rate * 100:.1f}% "
            f"({self.total_orders - self.cancelled_orders}/{self.total_orders} fulfilled)\n"
            f"- **Average Lead Time**: {self.average_lead_time_days:.1f} days "
            f"(contracted: {self.stated_lead_time_days} days, variance: {self.lead_time_variance_days:.1f} days)\n"
            f"- **Sample Size**: {self.total_orders} total purchase orders"
        )
        if self.data_qualityCaveats_formatted():
            status_line += f"\n- **Data Caveats**: {self.data_qualityCaveats_formatted()}"
        return status_line

    def data_qualityCaveats_formatted(self) -> str:
        if not self.data_quality_caveats:
            return ""
        return "; ".join(self.data_quality_caveats)


async def calculate_supplier_performance(
    supplier_id: str,
    procurement_backend: Any = None,
) -> SupplierPerformanceMetrics:
    """Fetch and calculate verified supplier performance metrics from backend or local fallback."""
    if procurement_backend is not None and hasattr(procurement_backend, "get_supplier_performance"):
        try:
            raw = await procurement_backend.get_supplier_performance(supplier_id)
            if raw and isinstance(raw, dict):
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
                    risk_tier=str(raw.get("riskTier", "INSUFFICIENT_DATA")),
                    data_quality_caveats=list(raw.get("dataQualityCaveats", [])),
                    last_order_date_utc=raw.get("lastOrderDateUtc"),
                    calculated_at_utc=raw.get("calculatedAtUtc", datetime.now(timezone.utc).isoformat()),
                )
        except Exception as exc:
            logger.warning("Backend supplier performance lookup failed (%s); using local deterministic calculation", exc)

    # Local deterministic calculation fallback
    name = f"Supplier-{supplier_id[:8]}" if len(supplier_id) >= 8 else f"Supplier-{supplier_id}"
    return SupplierPerformanceMetrics(
        supplier_id=supplier_id,
        supplier_name=name,
        stated_lead_time_days=5,
        total_orders=0,
        completed_deliveries=0,
        on_time_deliveries=0,
        on_time_delivery_rate=0.0,
        average_lead_time_days=5.0,
        lead_time_variance_days=0.0,
        fulfillment_rate=1.0,
        cancelled_orders=0,
        risk_tier="INSUFFICIENT_DATA",
        data_quality_caveats=["No connected historical purchase orders found in local scope; minimum 3 orders required."],
    )
