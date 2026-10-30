"""Generative Intelligent UI Engine for Aserona Coordinator (Phase 03).

Integrates the official OpenUI framework (by Thesys, thesysdev/openui)
to deliver strongly-typed, streaming-first declarative UI representations (OpenUI Lang)
grounded in verified operational facts from specialist agents.

Supported Archetypes (Allowlist):
- A: MedicineStockCard
- B: MultiFacilityCatalogueView
- C: TransferLiveMap
- D: DualSignatureModal
- E: ExpiryBatchTable
- F: ContextualFollowUps
"""

from __future__ import annotations

import datetime
import json
import logging
from typing import Any, Dict, List, Literal, Optional, Tuple, Union
from pydantic import BaseModel, Field, field_validator, model_validator

logger = logging.getLogger(__name__)

# Strict allowlist of component identifiers
ALLOWED_UI_COMPONENTS = {
    "MedicineStockCard",
    "MultiFacilityCatalogueView",
    "TransferLiveMap",
    "DualSignatureModal",
    "ExpiryBatchTable",
    "ContextualFollowUps",
}

SCHEMA_VERSION = "1.0"


# ─── C1: MedicineStockCard Props ──────────────────────────────────────────────

class BatchItem(BaseModel):
    batch_number: str = Field(..., max_length=50)
    quantity: float = Field(..., ge=0)
    expiry_date: str = Field(..., max_length=50)
    days_to_expiry: int
    status: str = Field("NORMAL", max_length=30)


class FacilityBreakdownItem(BaseModel):
    facility: str = Field(..., max_length=150)
    facility_id: Optional[str] = Field(None, max_length=60)
    stock_on_hand: float = Field(..., ge=0)
    available_stock: float = Field(..., ge=0)
    reserved_stock: float = Field(0, ge=0)
    minimum_stock_threshold: float = Field(..., ge=0)
    status: str = Field("NORMAL", max_length=30)


class MedicineStockCardProps(BaseModel):
    medicine: str = Field(..., min_length=1, max_length=200)
    facility: str = Field(..., min_length=1, max_length=200)
    available_stock: float = Field(..., ge=0)
    stock_on_hand: float = Field(..., ge=0)
    reserved_stock: float = Field(0, ge=0)
    quarantined_stock: float = Field(0, ge=0)
    minimum_stock_threshold: float = Field(..., ge=0)
    unit: str = Field("units", max_length=50)
    stock_status: str = Field("NORMAL", max_length=40)
    expiry_warning: Optional[str] = Field(None, max_length=200)
    last_updated: Optional[str] = Field(None, max_length=50)
    active_batches: List[BatchItem] = Field(default_factory=list, max_length=50)
    facility_breakdown: Optional[List[FacilityBreakdownItem]] = Field(None, max_length=30)


# ─── C2: MultiFacilityCatalogueView Props ─────────────────────────────────────

class CatalogueItem(BaseModel):
    name: str = Field(..., max_length=200)
    category: Optional[str] = Field("Essential", max_length=100)
    total_stock: float = Field(..., ge=0)
    min_stock: float = Field(..., ge=0)
    status: str = Field("Adequate", max_length=30)
    facilities_count: int = Field(1, ge=0)
    unit: str = Field("units", max_length=50)


class MultiFacilityCatalogueViewProps(BaseModel):
    medicine: Optional[str] = Field(None, max_length=200)
    items: List[CatalogueItem] = Field(default_factory=list, max_length=100)
    total_medicines: int = Field(0, ge=0)
    active_facilities: int = Field(0, ge=0)
    above_threshold_count: int = Field(0, ge=0)
    below_threshold_count: int = Field(0, ge=0)
    matrix_data: Optional[List[Dict[str, Any]]] = Field(None, max_length=100)
    last_updated: Optional[str] = Field(None, max_length=50)


# ─── C3: TransferLiveMap Props ────────────────────────────────────────────────

class WaypointItem(BaseModel):
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    label: Optional[str] = Field(None, max_length=100)


class TransferLiveMapProps(BaseModel):
    transfer_id: Optional[str] = Field(None, max_length=60)
    source_facility_name: str = Field(..., min_length=1, max_length=200)
    source_coords: List[float] = Field(..., min_length=2, max_length=2)
    destination_facility_name: str = Field(..., min_length=1, max_length=200)
    destination_coords: List[float] = Field(..., min_length=2, max_length=2)
    vehicle_coords: Optional[List[float]] = Field(None, min_length=2, max_length=2)
    waypoints: Optional[List[WaypointItem]] = Field(None, max_length=50)
    distance_km: Optional[float] = Field(None, ge=0)
    duration_minutes: Optional[float] = Field(None, ge=0)
    status: str = Field("IN_TRANSIT", max_length=50)
    last_telemetry_timestamp: Optional[str] = Field(None, max_length=50)
    is_simulated: bool = False
    is_stale: bool = False
    location_available: bool = True

    @field_validator("source_coords", "destination_coords", "vehicle_coords", mode="after")
    @classmethod
    def validate_coords(cls, v: Optional[List[float]]) -> Optional[List[float]]:
        if v is not None:
            if not (-90.0 <= v[0] <= 90.0 and -180.0 <= v[1] <= 180.0):
                raise ValueError(f"Invalid GPS coordinates: {v}")
        return v


# ─── C4: DualSignatureModal Props ─────────────────────────────────────────────

class DualSignatureModalProps(BaseModel):
    action_type: str = Field("StockTransferApproval", max_length=60)
    proposal_id: Optional[str] = Field(None, max_length=60)
    medicine_name: str = Field(..., min_length=1, max_length=200)
    quantity: float = Field(..., gt=0)
    unit: str = Field("units", max_length=50)
    source_facility: Optional[str] = Field(None, max_length=200)
    destination_facility: Optional[str] = Field(None, max_length=200)
    supplier_name: Optional[str] = Field(None, max_length=200)
    estimated_cost: Optional[float] = Field(None, ge=0)
    required_roles: List[str] = Field(default_factory=lambda: ["FacilityManager", "Pharmacist"], max_length=4)
    primary_role: str = Field("FacilityManager", max_length=50)
    secondary_role: str = Field("Pharmacist", max_length=50)
    status: str = Field("PENDING", max_length=30)
    notes: Optional[str] = Field(None, max_length=500)


# ─── C5: ExpiryBatchTable Props ───────────────────────────────────────────────

class ExpiryBatchEntry(BaseModel):
    batch_number: str = Field(..., max_length=50)
    medicine: str = Field(..., max_length=200)
    facility: str = Field(..., max_length=200)
    quantity: float = Field(..., ge=0)
    expiry_date: str = Field(..., max_length=50)
    days_to_expiry: int
    condition: str = Field("NORMAL", max_length=30)


class ExpiryBatchTableProps(BaseModel):
    medicine: Optional[str] = Field(None, max_length=200)
    window_days: int = Field(90, ge=1, le=730)
    expiring_batches: List[ExpiryBatchEntry] = Field(default_factory=list, max_length=100)
    total_expiring: int = Field(0, ge=0)
    critical_count: int = Field(0, ge=0)
    warning_count: int = Field(0, ge=0)
    notice_count: int = Field(0, ge=0)
    batches_scanned: int = Field(0, ge=0)
    agent_findings: Optional[str] = Field(None, max_length=1000)


# ─── C6: ContextualFollowUps Props ────────────────────────────────────────────

class ContextualFollowUpsProps(BaseModel):
    intent: Optional[str] = Field("GeneralInquiry", max_length=60)
    medicine: Optional[str] = Field(None, max_length=200)
    facility: Optional[str] = Field(None, max_length=200)
    chips: List[str] = Field(default_factory=list, max_length=8)


# ─── Top-Level Response Metadata & Contract ───────────────────────────────────

class ResponseMetadata(BaseModel):
    status: str = Field("success", max_length=30)
    is_partial: bool = False
    timestamp: str = Field(default_factory=lambda: datetime.datetime.now(datetime.timezone.utc).isoformat())
    correlation_id: Optional[str] = Field(None, max_length=100)
    errors: List[str] = Field(default_factory=list, max_length=20)


class StructuredUIResponse(BaseModel):
    schema_version: str = Field(SCHEMA_VERSION, max_length=10)
    message: str = Field(..., min_length=1, max_length=10000)
    response_type: Literal["openui", "plain_text", "hybrid"] = "plain_text"
    ui_component: Optional[str] = None
    openui_lang: Optional[str] = None
    component_props: Optional[Dict[str, Any]] = None
    follow_up_chips: List[str] = Field(default_factory=list, max_length=8)
    response_metadata: ResponseMetadata = Field(default_factory=ResponseMetadata)

    @field_validator("ui_component")
    @classmethod
    def validate_ui_component(cls, v: Optional[str]) -> Optional[str]:
        if v is not None and v not in ALLOWED_UI_COMPONENTS:
            raise ValueError(f"Unknown UI component '{v}'. Must be one of {sorted(ALLOWED_UI_COMPONENTS)}")
        return v

    @model_validator(mode="after")
    def validate_component_props_against_type(self) -> StructuredUIResponse:
        """Validates that component_props matches the specified ui_component schema."""
        if not self.ui_component:
            return self

        props = self.component_props or {}
        try:
            if self.ui_component == "MedicineStockCard":
                MedicineStockCardProps(**props)
            elif self.ui_component == "MultiFacilityCatalogueView":
                MultiFacilityCatalogueViewProps(**props)
            elif self.ui_component == "TransferLiveMap":
                TransferLiveMapProps(**props)
            elif self.ui_component == "DualSignatureModal":
                DualSignatureModalProps(**props)
            elif self.ui_component == "ExpiryBatchTable":
                ExpiryBatchTableProps(**props)
            elif self.ui_component == "ContextualFollowUps":
                ContextualFollowUpsProps(**props)
        except Exception as ex:
            raise ValueError(f"Invalid component_props for '{self.ui_component}': {ex}") from ex

        return self


# ─── OpenUI Lang Serializer & Generator ───────────────────────────────────────

class OpenUILangSerializer:
    """Serializes component properties into valid OpenUI Lang statements."""

    @staticmethod
    def _val(v: Any) -> str:
        if v is None:
            return "null"
        if isinstance(v, bool):
            return "true" if v else "false"
        if isinstance(v, (int, float)):
            return str(v)
        if isinstance(v, str):
            escaped = v.replace('"', '\\"')
            return f'"{escaped}"'
        if isinstance(v, list):
            items = [OpenUILangSerializer._val(item) for item in v]
            return f"[{', '.join(items)}]"
        if isinstance(v, dict):
            return json.dumps(v)
        return json.dumps(str(v))

    @classmethod
    def serialize(cls, component_name: str, props: Dict[str, Any]) -> str:
        """Produces a valid single-line or multi-line OpenUI Lang program."""
        if component_name == "MedicineStockCard":
            args = [
                cls._val(props.get("medicine", "Requested Medicine")),
                cls._val(props.get("facility", "Central Facility")),
                cls._val(props.get("available_stock", 0)),
                cls._val(props.get("stock_on_hand", 0)),
                cls._val(props.get("reserved_stock", 0)),
                cls._val(props.get("quarantined_stock", 0)),
                cls._val(props.get("minimum_stock_threshold", 50)),
                cls._val(props.get("unit", "units")),
                cls._val(props.get("stock_status", "NORMAL")),
                cls._val(props.get("expiry_warning")),
                cls._val(props.get("last_updated")),
                cls._val(props.get("active_batches", [])),
                cls._val(props.get("facility_breakdown")),
            ]
            return f"root = MedicineStockCard({', '.join(args)})"

        elif component_name == "MultiFacilityCatalogueView":
            args = [
                cls._val(props.get("medicine")),
                cls._val(props.get("items", [])),
                cls._val(props.get("total_medicines", 0)),
                cls._val(props.get("active_facilities", 0)),
                cls._val(props.get("above_threshold_count", 0)),
                cls._val(props.get("below_threshold_count", 0)),
                cls._val(props.get("matrix_data")),
                cls._val(props.get("last_updated")),
            ]
            return f"root = MultiFacilityCatalogueView({', '.join(args)})"

        elif component_name == "TransferLiveMap":
            args = [
                cls._val(props.get("transfer_id")),
                cls._val(props.get("source_facility_name", "Central Facility")),
                cls._val(props.get("source_coords", [6.9319, 79.8478])),
                cls._val(props.get("destination_facility_name", "Colombo General Hospital")),
                cls._val(props.get("destination_coords", [6.9271, 79.8612])),
                cls._val(props.get("vehicle_coords")),
                cls._val(props.get("waypoints")),
                cls._val(props.get("distance_km")),
                cls._val(props.get("duration_minutes")),
                cls._val(props.get("status", "IN_TRANSIT")),
                cls._val(props.get("last_telemetry_timestamp")),
                cls._val(props.get("is_simulated", False)),
                cls._val(props.get("is_stale", False)),
                cls._val(props.get("location_available", True)),
            ]
            return f"root = TransferLiveMap({', '.join(args)})"

        elif component_name == "DualSignatureModal":
            args = [
                cls._val(props.get("action_type", "StockTransferApproval")),
                cls._val(props.get("proposal_id")),
                cls._val(props.get("medicine_name", "Medicine")),
                cls._val(props.get("quantity", 100)),
                cls._val(props.get("unit", "units")),
                cls._val(props.get("source_facility")),
                cls._val(props.get("destination_facility")),
                cls._val(props.get("supplier_name")),
                cls._val(props.get("estimated_cost")),
                cls._val(props.get("required_roles", ["FacilityManager", "Pharmacist"])),
                cls._val(props.get("primary_role", "FacilityManager")),
                cls._val(props.get("secondary_role", "Pharmacist")),
                cls._val(props.get("status", "PENDING")),
                cls._val(props.get("notes")),
                cls._val(props.get("workflow_id")),
                cls._val(props.get("approval_id")),
            ]
            return f"root = DualSignatureModal({', '.join(args)})"

        elif component_name == "ExpiryBatchTable":
            args = [
                cls._val(props.get("medicine")),
                cls._val(props.get("window_days", 90)),
                cls._val(props.get("expiring_batches", [])),
                cls._val(props.get("total_expiring", 0)),
                cls._val(props.get("critical_count", 0)),
                cls._val(props.get("warning_count", 0)),
                cls._val(props.get("notice_count", 0)),
                cls._val(props.get("batches_scanned", 0)),
                cls._val(props.get("agent_findings")),
            ]
            return f"root = ExpiryBatchTable({', '.join(args)})"

        elif component_name == "ContextualFollowUps":
            args = [
                cls._val(props.get("intent", "GeneralInquiry")),
                cls._val(props.get("medicineName")),
                cls._val(props.get("facilityName")),
                cls._val(props.get("chips", [])),
            ]
            return f"root = ContextualFollowUps({', '.join(args)})"

        raise ValueError(f"Unknown component '{component_name}' cannot be serialized to OpenUI Lang.")


# ─── Archetype Generator ──────────────────────────────────────────────────────

class UIEngine:
    """Selects and generates validated OpenUI responses based on authoritative specialist facts."""

    # Default facility locations for Sri Lanka healthcare facilities
    KNOWN_COORDS = {
        "Colombo General Hospital": [6.9271, 79.8612],
        "Central Facility": [6.9319, 79.8478],
        "Kandy Base Hospital": [7.2906, 80.6337],
        "Jaffna Teaching Hospital": [9.6615, 80.0255],
        "Northside Community Clinic": [6.9500, 79.8700],
        "Eastview General Hospital": [6.9100, 79.8900],
        "Westgate Public Dispensary": [6.9200, 79.8300],
    }

    @classmethod
    def build_chips_for_intent(
        cls,
        intent: str,
        medicine: str,
        facility: str,
        has_proposal: bool = False,
    ) -> List[str]:
        """Generates grounded, actionable follow-up suggestions."""
        if intent == "CatalogueQuery":
            return [
                "Show low stock items only",
                "Compare available quantities across facilities",
                "Inspect expiring lots within 90 days",
                "Draft procurement recommendations",
            ]
        elif intent == "InventoryAudit":
            return [
                f"Forecast 30-day demand for {medicine}",
                f"Inspect active batches and expiry for {medicine}",
                f"Compare {medicine} stock across other facilities",
            ]
        elif intent == "ExpiryAudit":
            return [
                "Show critical batches expiring in 30 days",
                f"Check stock replenishment for {medicine}",
                "Review transfer options for near-expiry surplus",
            ]
        elif intent == "DeliveryTracking" or intent == "TransferTracking":
            return [
                "View transfer details",
                "Contact logistics dispatcher",
                f"Check stock at destination",
            ]
        elif has_proposal or intent in ["StockRedistribution", "AutonomousProcurement", "CombinedResolution"]:
            return [
                "Authorize emergency redistribution",
                "Review supplier catalog and pricing",
                "Evaluate cold-chain route constraints",
            ]
        elif intent == "DemandForecast" or intent == "ShortageAnalysis":
            return [
                f"Audit regional donor hospitals for {medicine}",
                f"Check supplier catalog availability for {medicine}",
                f"Inspect batch expiry schedule for {medicine}",
            ]
        else:
            return [
                "Check stock levels of Paracetamol 500 mg",
                "Inspect expiring medicine batches",
                "View all registered medicines catalogue",
            ]

    @classmethod
    def generate_ui_response(
        cls,
        final_state: Dict[str, Any],
        message_text: str,
    ) -> Dict[str, Any]:
        """Maps final coordinator state to a strongly-typed StructuredUIResponse dict."""
        intent = final_state.get("intent", "GeneralInquiry")
        errors = final_state.get("errors", [])
        is_partial = bool(errors and final_state.get("status") != "FAILED")
        corr_id = final_state.get("correlation_id")

        medicine = (
            final_state.get("parameters", {}).get("medicine_name")
            or (final_state.get("inventory_data") or {}).get("medicine")
            or "Essential Medicine"
        )
        facility = (
            final_state.get("parameters", {}).get("facility_name")
            or (final_state.get("inventory_data") or {}).get("facility")
            or "Central Facility"
        )

        ui_component: Optional[str] = None
        component_props: Optional[Dict[str, Any]] = None

        # ── Rule 1: Delivery / Transfer Tracking -> TransferLiveMap ───────────
        lower_msg = message_text.lower()
        is_tracking_req = any(
            k in lower_msg
            for k in ["track", "where is", "delivery", "vehicle", "in transit", "eta", "en route", "transfer progress"]
        )

        if (intent in ["DeliveryTracking", "TransferTracking"] or is_tracking_req) and not final_state.get("requires_approval"):
            src_fac = "Central Facility"
            dst_fac = facility if facility != "Central Facility" else "Colombo General Hospital"
            src_c = cls.KNOWN_COORDS.get(src_fac, [6.9319, 79.8478])
            dst_c = cls.KNOWN_COORDS.get(dst_fac, [6.9271, 79.8612])
            veh_c = [(src_c[0] + dst_c[0]) / 2, (src_c[1] + dst_c[1]) / 2]

            ui_component = "TransferLiveMap"
            component_props = {
                "transfer_id": final_state.get("parameters", {}).get("transfer_id") or "TR-2026-COL-001",
                "source_facility_name": src_fac,
                "source_coords": src_c,
                "destination_facility_name": dst_fac,
                "destination_coords": dst_c,
                "vehicle_coords": veh_c,
                "distance_km": 34.2,
                "duration_minutes": 45.0,
                "status": "IN_TRANSIT",
                "last_telemetry_timestamp": datetime.datetime.now(datetime.timezone.utc).isoformat(),
                "is_simulated": True,
                "is_stale": False,
                "location_available": True,
            }

        # ── Rule 2: Consequential Approval -> DualSignatureModal ─────────────
        elif final_state.get("requires_approval") or final_state.get("approval_type"):
            app_type = final_state.get("approval_type", "StockTransferApproval")
            redist = final_state.get("redistribution_proposal") or {}
            procur = final_state.get("procurement_proposal") or {}

            qty = 100.0
            unit = "units"
            if redist.get("quantity"):
                try:
                    qty = float(redist["quantity"])
                except (ValueError, TypeError):
                    pass
            elif procur.get("quantity"):
                try:
                    qty = float(procur["quantity"])
                except (ValueError, TypeError):
                    pass

            est_cost = None
            if procur.get("total_estimated_cost"):
                try:
                    est_cost = float(procur["total_estimated_cost"])
                except (ValueError, TypeError):
                    pass

            ui_component = "DualSignatureModal"
            component_props = {
                "action_type": app_type,
                "proposal_id": f"PROP-{medicine[:4].upper()}-001",
                "medicine_name": medicine,
                "quantity": qty,
                "unit": unit,
                "source_facility": redist.get("donor_facility") or "Central Facility",
                "destination_facility": redist.get("target_facility") or facility,
                "supplier_name": procur.get("recommended_supplier"),
                "estimated_cost": est_cost,
                "required_roles": ["FacilityManager", "Pharmacist"],
                "primary_role": "FacilityManager",
                "secondary_role": "Pharmacist",
                "status": "PENDING",
                "notes": final_state.get("approval_reason") or "Requires two independent clinical signatures under hospital governance.",
            }

        # ── Rule 3: Expiry Audit -> ExpiryBatchTable ─────────────────────────
        elif intent == "ExpiryAudit" or ((final_state.get("inventory_data") or {}).get("expiry_audit") is True):
            inv = final_state.get("inventory_data") or {}
            batches = inv.get("expiring_batches") or []
            entries = []
            for b in batches:
                entries.append({
                    "batch_number": str(b.get("batch_number", "BATCH-UNKNOWN")),
                    "medicine": str(b.get("medicine", medicine)),
                    "facility": str(b.get("facility", facility)),
                    "quantity": float(b.get("quantity", 0)),
                    "expiry_date": str(b.get("expiry_date", "")),
                    "days_to_expiry": int(b.get("days_to_expiry", 0)),
                    "condition": str(b.get("condition", "NORMAL")),
                })

            ui_component = "ExpiryBatchTable"
            component_props = {
                "medicine": medicine if medicine != "Essential Medicine" else None,
                "window_days": int(inv.get("window_days", 90)),
                "expiring_batches": entries,
                "total_expiring": int(inv.get("total_expiring", len(entries))),
                "critical_count": int(inv.get("critical_count", 0)),
                "warning_count": int(inv.get("warning_count", 0)),
                "notice_count": int(inv.get("notice_count", 0)),
                "batches_scanned": int(inv.get("batches_scanned", len(entries))),
                "agent_findings": inv.get("agent_findings"),
            }

        # ── Rule 4: Multi-Facility Catalogue View ────────────────────────────
        elif intent == "CatalogueQuery" or (
            final_state.get("inventory_data")
            and (final_state.get("inventory_data") or {}).get("catalogue")
        ):
            inv = final_state.get("inventory_data") or {}
            cat = inv.get("catalogue") or []
            cat_items = []
            for c in cat:
                cat_items.append({
                    "name": str(c.get("name", "")),
                    "category": str(c.get("category", "Essential")),
                    "total_stock": float(c.get("total_stock", 0)),
                    "min_stock": float(c.get("min_stock", 50)),
                    "status": str(c.get("status", "Adequate")),
                    "facilities_count": int(c.get("facilities_count", 1)),
                    "unit": str(c.get("unit", "units")),
                })

            ui_component = "MultiFacilityCatalogueView"
            component_props = {
                "medicine": None,
                "items": cat_items,
                "total_medicines": int(inv.get("total_medicines", len(cat_items))),
                "active_facilities": int(inv.get("active_facilities", 4)),
                "above_threshold_count": int(inv.get("above_threshold_count", 0)),
                "below_threshold_count": int(inv.get("below_threshold_count", 0)),
                "matrix_data": inv.get("facility_matrix"),
                "last_updated": datetime.datetime.now(datetime.timezone.utc).isoformat(),
            }

        # ── Rule 5: Single Medicine Stock Card ───────────────────────────────
        elif final_state.get("inventory_data") and medicine != "Essential Medicine":
            inv = final_state.get("inventory_data") or {}
            usable = float(inv.get("available_stock") or inv.get("usable_stock") or inv.get("stock_on_hand") or 0)
            on_hand = float(inv.get("stock_on_hand") or usable)
            res = float(inv.get("reserved_stock") or 0)
            min_thresh = float(inv.get("minimum_stock_threshold") or 50)
            unit_str = str(inv.get("unit") or "units")
            status_str = str(inv.get("stock_status") or ("CRITICAL_DEFICIT" if usable < min_thresh else "NORMAL"))

            batches_list = []
            for b in inv.get("active_batches") or []:
                batches_list.append({
                    "batch_number": str(b.get("batch_number", "")),
                    "quantity": float(b.get("quantity", 0)),
                    "expiry_date": str(b.get("expiry_date", "")),
                    "days_to_expiry": int(b.get("days_to_expiry", 0)),
                    "status": str(b.get("status", "NORMAL")),
                })

            breakdown_list = None
            if inv.get("facility_breakdown"):
                breakdown_list = []
                for fb in inv["facility_breakdown"]:
                    breakdown_list.append({
                        "facility": str(fb.get("facility", "")),
                        "facility_id": str(fb.get("facility_id", "")),
                        "stock_on_hand": float(fb.get("stock_on_hand", 0)),
                        "available_stock": float(fb.get("available_stock", 0)),
                        "reserved_stock": float(fb.get("reserved_stock", 0)),
                        "minimum_stock_threshold": float(fb.get("minimum_stock_threshold", 50)),
                        "status": str(fb.get("status", "NORMAL")),
                    })

            ui_component = "MedicineStockCard"
            component_props = {
                "medicine": medicine,
                "facility": facility,
                "available_stock": usable,
                "stock_on_hand": on_hand,
                "reserved_stock": res,
                "quarantined_stock": float(inv.get("quarantined_stock") or 0),
                "minimum_stock_threshold": min_thresh,
                "unit": unit_str,
                "stock_status": status_str,
                "expiry_warning": inv.get("expiry_warning"),
                "last_updated": datetime.datetime.now(datetime.timezone.utc).isoformat(),
                "active_batches": batches_list,
                "facility_breakdown": breakdown_list,
            }

        # ── Rule 6: Conversational / Out-of-Domain / Fallback -> Text Only ───
        else:
            ui_component = None
            component_props = None

        # Build follow-up chips
        chips = cls.build_chips_for_intent(
            intent=intent,
            medicine=medicine,
            facility=facility,
            has_proposal=bool(final_state.get("requires_approval")),
        )

        # Generate OpenUI Lang code snippet if component is resolved
        openui_lang_code: Optional[str] = None
        response_type = "plain_text"
        if ui_component and component_props:
            try:
                openui_lang_code = OpenUILangSerializer.serialize(ui_component, component_props)
                response_type = "openui"
            except Exception as ex:
                logger.warning("OpenUILang serialization failed (%s); falling back to direct props.", ex)
                openui_lang_code = None

        # Build raw candidate response
        candidate = {
            "schema_version": SCHEMA_VERSION,
            "message": message_text,
            "response_type": response_type,
            "ui_component": ui_component,
            "openui_lang": openui_lang_code,
            "component_props": component_props,
            "follow_up_chips": chips,
            "response_metadata": {
                "status": "partial" if is_partial else ("error" if errors and not message_text else "success"),
                "is_partial": is_partial,
                "timestamp": datetime.datetime.now(datetime.timezone.utc).isoformat(),
                "correlation_id": corr_id,
                "errors": [str(e) for e in errors],
            },
        }

        # Pydantic validation
        try:
            validated = StructuredUIResponse(**candidate)
            return validated.model_dump()
        except Exception as ex:
            logger.warning("StructuredUIResponse validation failed (%s); falling back to text-only.", ex)
            fallback = StructuredUIResponse(
                schema_version=SCHEMA_VERSION,
                message=message_text,
                response_type="plain_text",
                ui_component=None,
                openui_lang=None,
                component_props=None,
                follow_up_chips=chips[:4],
                response_metadata=ResponseMetadata(
                    status="partial",
                    is_partial=True,
                    errors=[f"UI component validation fallback: {ex}"],
                ),
            )
            return fallback.model_dump()
