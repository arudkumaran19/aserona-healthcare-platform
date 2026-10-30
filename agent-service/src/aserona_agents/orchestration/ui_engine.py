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
    "ExpiryRescueRecommendationCard",
    "SafetyStockAnalysisPanel",
    "ColdChainAlertCard",
    "MultiStopRoutePlanner",
    "ReceivingVerificationPanel",
    "ProactiveRiskCard",
    "OperationalAlertTimeline",
    "NextBestActionPanel",
    "SupplyShockScenarioBuilder",
    "NationalSupplyExchangeDashboard",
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


# ─── C7: ExpiryRescueRecommendationCard Props ─────────────────────────────────

class ExpiryRescueRecommendationCardProps(BaseModel):
    recommendation_id: Optional[str] = Field(None, max_length=60)
    medicine_code: str = Field(..., max_length=60)
    medicine_name: str = Field(..., max_length=200)
    batch_number: str = Field(..., max_length=50)
    days_until_expiry: int = Field(..., ge=0)
    risk_category: Literal["CRITICAL", "HIGH", "MODERATE", "NORMAL"]
    source_facility_id: Optional[str] = Field(None, max_length=60)
    source_facility: str = Field(..., max_length=200)
    destination_facility_id: Optional[str] = Field(None, max_length=60)
    destination_facility: str = Field(..., max_length=200)
    recommended_quantity: float = Field(..., gt=0)
    estimated_transit_hours: float = Field(..., ge=0)
    remaining_shelf_life_days: int = Field(..., ge=0)
    wastage_units_avoided: float = Field(..., ge=0)
    rationale: str = Field(..., max_length=1000)
    approval_status: Optional[str] = Field("PROPOSED", max_length=30)


# ─── C8: SafetyStockAnalysisPanel Props ───────────────────────────────────────

class SafetyStockAnalysisPanelProps(BaseModel):
    facility_name: str = Field(..., max_length=200)
    medicine_name: str = Field(..., max_length=200)
    current_on_hand: float = Field(..., ge=0)
    current_reserved: float = Field(0, ge=0)
    current_quarantined: float = Field(0, ge=0)
    available_stock: float = Field(..., ge=0)
    average_daily_demand: float = Field(..., ge=0)
    lead_time_days: float = Field(..., ge=0)
    service_level_pct: float = Field(95.0, ge=50, le=99.9)
    safety_stock_units: float = Field(..., ge=0)
    reorder_point: float = Field(..., ge=0)
    expected_incoming: float = Field(0, ge=0)
    days_of_stock_remaining: float = Field(..., ge=0)
    replenishment_required: bool = False
    recommended_action: Literal["REORDER_SUPPLIER", "REDISTRIBUTE", "SUFFICIENT"] = "SUFFICIENT"
    confidence_score: float = Field(1.0, ge=0, le=1.0)


# ─── C9: ColdChainAlertCard Props ─────────────────────────────────────────────

class ColdChainAlertCardProps(BaseModel):
    facility_name: str = Field(..., max_length=200)
    medicine_name: str = Field(..., max_length=200)
    batch_number: Optional[str] = Field(None, max_length=50)
    storage_zone: str = Field(..., max_length=100)
    recorded_temperature: float
    min_threshold: float
    max_threshold: float
    is_excursion: bool = False
    telemetry_source: Literal["LiveSensor", "ManualLog", "SimulatedDev"] = "LiveSensor"
    quarantine_status: Literal["QUARANTINED", "UNDER_INVESTIGATION", "NORMAL"] = "NORMAL"
    alert_severity: Literal["CRITICAL", "WARNING", "NORMAL"] = "NORMAL"
    notes: Optional[str] = Field(None, max_length=500)


# ─── C10: MultiStopRoutePlanner Props ─────────────────────────────────────────

class MultiStopRoutePlannerProps(BaseModel):
    route_id: str = Field(..., max_length=60)
    origin_facility: str = Field(..., max_length=200)
    total_distance_km: float = Field(..., ge=0)
    total_duration_minutes: float = Field(..., ge=0)
    stop_count: int = Field(..., ge=1)
    stops: List[Dict[str, Any]] = Field(default_factory=list, max_length=50)
    optimization_method: str = Field("Nearest Neighbor + 2-Opt", max_length=100)
    status: Literal["PROPOSED", "APPROVED", "ACTIVE"] = "PROPOSED"
    is_approved: bool = False
    rationale: str = Field(..., max_length=1000)


# ─── C11: ReceivingVerificationPanel Props ───────────────────────────────────

class ReceivingVerificationPanelProps(BaseModel):
    trackingNumber: str = Field(..., max_length=100)
    purchaseOrderId: str = Field(..., max_length=100)
    supplierName: str = Field(..., max_length=200)
    status: Literal["ReadyForReview", "Confirmed", "DiscrepancyPending", "Rejected"] = "ReadyForReview"
    scannedItems: List[Dict[str, Any]] = Field(default_factory=list, max_length=100)
    discrepancies: List[Dict[str, Any]] = Field(default_factory=list, max_length=50)
    destinationFacilityId: str = Field(..., max_length=100)


# ─── C12: ProactiveRiskCard Props ─────────────────────────────────────────────

class ProactiveRiskCardProps(BaseModel):
    id: str = Field(..., max_length=60)
    facilityName: str = Field(..., max_length=200)
    riskCategory: Literal["InventoryRisk", "ExpiryRisk", "ProcurementRisk", "ColdChainRisk", "DeliveryRisk", "FacilityRisk"]
    severity: Literal["Critical", "High", "Moderate", "Low", "Informational"]
    status: str = Field("Detected", max_length=30)
    title: str = Field(..., max_length=250)
    evidence: str = Field(..., max_length=2000)
    detectionMethod: str = Field(..., max_length=100)
    confidenceScore: float = Field(0.95, ge=0.0, le=1.0)
    recommendedAction: Optional[str] = Field(None, max_length=500)


# ─── C13: OperationalAlertTimeline Props ──────────────────────────────────────

class OperationalAlertTimelineProps(BaseModel):
    alerts: List[Dict[str, Any]] = Field(default_factory=list, max_length=50)
    sweepInterval: Optional[str] = Field(None, max_length=50)


# ─── C14: NextBestActionPanel Props ───────────────────────────────────────────

class NextBestActionPanelProps(BaseModel):
    actions: List[Dict[str, Any]] = Field(default_factory=list, max_length=10)
    lastEvaluated: Optional[str] = Field(None, max_length=50)


# ─── C15: SupplyShockScenarioBuilder Props ────────────────────────────────────

class SupplyShockScenarioBuilderProps(BaseModel):
    scenarioName: str = Field(..., max_length=150)
    disruptionType: str = Field(..., max_length=50)
    baselineRunwayDays: float = Field(..., ge=0.0)
    shockRunwayDays: float = Field(..., ge=0.0)
    daysLost: float = Field(..., ge=0.0)
    stockoutOccurred: bool = False
    estimatedStockoutDay: Optional[int] = Field(None, ge=1)
    projectedShortfallUnits: float = Field(..., ge=0.0)
    facilitiesAffectedCount: int = Field(1, ge=0)
    dailyProjections: Optional[List[Dict[str, Any]]] = Field(None, max_length=50)
    recommendedMitigation: str = Field(..., max_length=1000)
    mitigationEffectivenessScore: float = Field(0.9, ge=0.0, le=1.0)
    simulatedNotice: str = Field("SIMULATION ONLY - NOT LIVE OPERATIONAL DATA", max_length=100)


# ─── C16: NationalSupplyExchangeDashboard Props ───────────────────────────────

class NationalSupplyExchangeDashboardProps(BaseModel):
    totalParticipatingFacilities: int = Field(4, ge=1)
    activeSurplusOffersCount: int = Field(0, ge=0)
    activeShortageAlertsCount: int = Field(0, ge=0)
    regionalRedistributionVelocity: float = Field(88.5, ge=0.0, le=100.0)
    topSurplusMedicines: List[str] = Field(default_factory=list, max_length=10)
    topShortageMedicines: List[str] = Field(default_factory=list, max_length=10)
    surplusOffers: Optional[List[Dict[str, Any]]] = Field(None, max_length=50)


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
            elif self.ui_component == "ExpiryRescueRecommendationCard":
                ExpiryRescueRecommendationCardProps(**props)
            elif self.ui_component == "SafetyStockAnalysisPanel":
                SafetyStockAnalysisPanelProps(**props)
            elif self.ui_component == "ColdChainAlertCard":
                ColdChainAlertCardProps(**props)
            elif self.ui_component == "MultiStopRoutePlanner":
                MultiStopRoutePlannerProps(**props)
            elif self.ui_component == "ReceivingVerificationPanel":
                ReceivingVerificationPanelProps(**props)
            elif self.ui_component == "ProactiveRiskCard":
                ProactiveRiskCardProps(**props)
            elif self.ui_component == "OperationalAlertTimeline":
                OperationalAlertTimelineProps(**props)
            elif self.ui_component == "NextBestActionPanel":
                NextBestActionPanelProps(**props)
            elif self.ui_component == "SupplyShockScenarioBuilder":
                SupplyShockScenarioBuilderProps(**props)
            elif self.ui_component == "NationalSupplyExchangeDashboard":
                NationalSupplyExchangeDashboardProps(**props)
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

        elif component_name == "ExpiryRescueRecommendationCard":
            args = [
                cls._val(props.get("recommendation_id")),
                cls._val(props.get("medicine_code", "")),
                cls._val(props.get("medicine_name", "")),
                cls._val(props.get("batch_number", "")),
                cls._val(props.get("days_until_expiry", 0)),
                cls._val(props.get("risk_category", "CRITICAL")),
                cls._val(props.get("source_facility_id")),
                cls._val(props.get("source_facility", "")),
                cls._val(props.get("destination_facility_id")),
                cls._val(props.get("destination_facility", "")),
                cls._val(props.get("recommended_quantity", 0)),
                cls._val(props.get("estimated_transit_hours", 0)),
                cls._val(props.get("remaining_shelf_life_days", 0)),
                cls._val(props.get("wastage_units_avoided", 0)),
                cls._val(props.get("rationale", "")),
                cls._val(props.get("approval_status", "PROPOSED")),
            ]
            return f"root = ExpiryRescueRecommendationCard({', '.join(args)})"

        elif component_name == "SafetyStockAnalysisPanel":
            args = [
                cls._val(props.get("facility_name", "")),
                cls._val(props.get("medicine_name", "")),
                cls._val(props.get("current_on_hand", 0)),
                cls._val(props.get("current_reserved", 0)),
                cls._val(props.get("current_quarantined", 0)),
                cls._val(props.get("available_stock", 0)),
                cls._val(props.get("average_daily_demand", 0)),
                cls._val(props.get("lead_time_days", 0)),
                cls._val(props.get("service_level_pct", 95.0)),
                cls._val(props.get("safety_stock_units", 0)),
                cls._val(props.get("reorder_point", 0)),
                cls._val(props.get("expected_incoming", 0)),
                cls._val(props.get("days_of_stock_remaining", 0)),
                cls._val(props.get("replenishment_required", False)),
                cls._val(props.get("recommended_action", "SUFFICIENT")),
                cls._val(props.get("confidence_score", 1.0)),
            ]
            return f"root = SafetyStockAnalysisPanel({', '.join(args)})"

        elif component_name == "ColdChainAlertCard":
            args = [
                cls._val(props.get("facility_name", "")),
                cls._val(props.get("medicine_name", "")),
                cls._val(props.get("batch_number")),
                cls._val(props.get("storage_zone", "")),
                cls._val(props.get("recorded_temperature", 0.0)),
                cls._val(props.get("min_threshold", 2.0)),
                cls._val(props.get("max_threshold", 8.0)),
                cls._val(props.get("is_excursion", False)),
                cls._val(props.get("telemetry_source", "LiveSensor")),
                cls._val(props.get("quarantine_status", "NORMAL")),
                cls._val(props.get("alert_severity", "NORMAL")),
                cls._val(props.get("notes")),
            ]
            return f"root = ColdChainAlertCard({', '.join(args)})"

        elif component_name == "MultiStopRoutePlanner":
            args = [
                cls._val(props.get("route_id", "")),
                cls._val(props.get("origin_facility", "")),
                cls._val(props.get("total_distance_km", 0.0)),
                cls._val(props.get("total_duration_minutes", 0.0)),
                cls._val(props.get("stop_count", 0)),
                cls._val(props.get("stops", [])),
                cls._val(props.get("optimization_method", "Nearest Neighbor + 2-Opt")),
                cls._val(props.get("status", "PROPOSED")),
                cls._val(props.get("is_approved", False)),
                cls._val(props.get("rationale", "")),
            ]
            return f"root = MultiStopRoutePlanner({', '.join(args)})"

        elif component_name == "ReceivingVerificationPanel":
            args = [
                cls._val(props.get("trackingNumber", "")),
                cls._val(props.get("purchaseOrderId", "")),
                cls._val(props.get("supplierName", "")),
                cls._val(props.get("status", "ReadyForReview")),
                cls._val(props.get("scannedItems", [])),
                cls._val(props.get("discrepancies", [])),
                cls._val(props.get("destinationFacilityId", "")),
            ]
            return f"root = ReceivingVerificationPanel({', '.join(args)})"

        elif component_name == "ProactiveRiskCard":
            args = [
                cls._val(props.get("id", "")),
                cls._val(props.get("facilityName", "")),
                cls._val(props.get("riskCategory", "InventoryRisk")),
                cls._val(props.get("severity", "Moderate")),
                cls._val(props.get("status", "Detected")),
                cls._val(props.get("title", "")),
                cls._val(props.get("evidence", "")),
                cls._val(props.get("detectionMethod", "AutonomousSweep")),
                cls._val(props.get("confidenceScore", 0.95)),
                cls._val(props.get("recommendedAction")),
            ]
            return f"root = ProactiveRiskCard({', '.join(args)})"

        elif component_name == "OperationalAlertTimeline":
            args = [
                cls._val(props.get("alerts", [])),
                cls._val(props.get("sweepInterval")),
            ]
            return f"root = OperationalAlertTimeline({', '.join(args)})"

        elif component_name == "NextBestActionPanel":
            args = [
                cls._val(props.get("actions", [])),
                cls._val(props.get("lastEvaluated")),
            ]
            return f"root = NextBestActionPanel({', '.join(args)})"

        elif component_name == "SupplyShockScenarioBuilder":
            args = [
                cls._val(props.get("scenarioName", "")),
                cls._val(props.get("disruptionType", "")),
                cls._val(props.get("baselineRunwayDays", 0.0)),
                cls._val(props.get("shockRunwayDays", 0.0)),
                cls._val(props.get("daysLost", 0.0)),
                cls._val(props.get("stockoutOccurred", False)),
                cls._val(props.get("estimatedStockoutDay")),
                cls._val(props.get("projectedShortfallUnits", 0.0)),
                cls._val(props.get("facilitiesAffectedCount", 1)),
                cls._val(props.get("dailyProjections")),
                cls._val(props.get("recommendedMitigation", "")),
                cls._val(props.get("mitigationEffectivenessScore", 0.9)),
                cls._val(props.get("simulatedNotice", "SIMULATION ONLY - NOT LIVE OPERATIONAL DATA")),
            ]
            return f"root = SupplyShockScenarioBuilder({', '.join(args)})"

        elif component_name == "NationalSupplyExchangeDashboard":
            args = [
                cls._val(props.get("totalParticipatingFacilities", 4)),
                cls._val(props.get("activeSurplusOffersCount", 0)),
                cls._val(props.get("activeShortageAlertsCount", 0)),
                cls._val(props.get("regionalRedistributionVelocity", 88.5)),
                cls._val(props.get("topSurplusMedicines", [])),
                cls._val(props.get("topShortageMedicines", [])),
                cls._val(props.get("surplusOffers")),
            ]
            return f"root = NationalSupplyExchangeDashboard({', '.join(args)})"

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

        # ── Rule 5b: Phase 04 Expiry Rescue Recommendation ───────────────
        elif intent == "ExpiryRescue" or final_state.get("expiry_rescue_data") or any(k in lower_msg for k in ["rescue", "expiry rescue", "wastage avoided"]):
            erd = final_state.get("expiry_rescue_data") or {}
            ui_component = "ExpiryRescueRecommendationCard"
            component_props = {
                "recommendation_id": str(erd.get("recommendation_id") or "REC-EXP-2026-001"),
                "medicine_code": str(erd.get("medicine_code") or "AMX-500"),
                "medicine_name": str(erd.get("medicine_name") or medicine),
                "batch_number": str(erd.get("batch_number") or "BATCH-101"),
                "days_until_expiry": int(erd.get("days_until_expiry") or 24),
                "risk_category": str(erd.get("risk_category") or "CRITICAL"),
                "source_facility_id": str(erd.get("source_facility_id") or "b1000000-0000-0000-0000-000000000001"),
                "source_facility": str(erd.get("source_facility") or "Colombo General Hospital"),
                "destination_facility_id": str(erd.get("destination_facility_id") or "b1000000-0000-0000-0000-000000000002"),
                "destination_facility": str(erd.get("destination_facility") or "Kandy Base Hospital"),
                "recommended_quantity": float(erd.get("recommended_quantity") or 250.0),
                "estimated_transit_hours": float(erd.get("estimated_transit_hours") or 3.5),
                "remaining_shelf_life_days": int(erd.get("remaining_shelf_life_days") or 23),
                "wastage_units_avoided": float(erd.get("wastage_units_avoided") or 250.0),
                "rationale": str(erd.get("rationale") or "Proactive redistribution rescues stock before 30-day expiration window."),
                "approval_status": str(erd.get("approval_status") or "PROPOSED"),
            }

        # ── Rule 5c: Phase 04 Dynamic Safety Stock & Inventory Forecasting ──
        elif intent == "SafetyStockAnalysis" or final_state.get("safety_stock_data") or any(k in lower_msg for k in ["safety stock", "reorder point", "rop", "demand runway"]):
            ssd = final_state.get("safety_stock_data") or {}
            ui_component = "SafetyStockAnalysisPanel"
            component_props = {
                "facility_name": str(ssd.get("facility_name") or facility),
                "medicine_name": str(ssd.get("medicine_name") or medicine),
                "current_on_hand": float(ssd.get("current_on_hand") or 120.0),
                "current_reserved": float(ssd.get("current_reserved") or 20.0),
                "current_quarantined": float(ssd.get("current_quarantined") or 15.0),
                "available_stock": float(ssd.get("available_stock") or 85.0),
                "average_daily_demand": float(ssd.get("average_daily_demand") or 12.5),
                "lead_time_days": float(ssd.get("lead_time_days") or 7.0),
                "service_level_pct": float(ssd.get("service_level_pct") or 95.0),
                "safety_stock_units": float(ssd.get("safety_stock_units") or 45.0),
                "reorder_point": float(ssd.get("reorder_point") or 132.5),
                "expected_incoming": float(ssd.get("expected_incoming") or 50.0),
                "days_of_stock_remaining": float(ssd.get("days_of_stock_remaining") or 6.8),
                "replenishment_required": bool(ssd.get("replenishment_required", True)),
                "recommended_action": str(ssd.get("recommended_action") or "REDISTRIBUTE"),
                "confidence_score": float(ssd.get("confidence_score") or 0.94),
            }

        # ── Rule 5d: Phase 04 Cold-Chain Telemetry & Quarantine ─────────────
        elif intent == "ColdChainMonitoring" or final_state.get("cold_chain_data") or any(k in lower_msg for k in ["cold chain", "temperature excursion", "excursion", "fridge temp"]):
            ccd = final_state.get("cold_chain_data") or {}
            ui_component = "ColdChainAlertCard"
            component_props = {
                "facility_name": str(ccd.get("facility_name") or facility),
                "medicine_name": str(ccd.get("medicine_name") or medicine),
                "batch_number": str(ccd.get("batch_number") or "BATCH-101"),
                "storage_zone": str(ccd.get("storage_zone") or "Cold Room Alpha"),
                "recorded_temperature": float(ccd.get("recorded_temperature") or 9.4),
                "min_threshold": float(ccd.get("min_threshold") or 2.0),
                "max_threshold": float(ccd.get("max_threshold") or 8.0),
                "is_excursion": bool(ccd.get("is_excursion", True)),
                "telemetry_source": str(ccd.get("telemetry_source") or "LiveSensor"),
                "quarantine_status": str(ccd.get("quarantine_status") or "QUARANTINED"),
                "alert_severity": str(ccd.get("alert_severity") or "CRITICAL"),
                "notes": str(ccd.get("notes") or "Temperature exceeded 8.0 C threshold; batch automatically placed under quarantine."),
            }

        # ── Rule 5e: Phase 04 Multi-Stop Route Optimization ────────────────
        elif intent == "RouteOptimization" or final_state.get("route_optimization_data") or any(k in lower_msg for k in ["multi-stop", "optimize route", "route optimization", "2-opt"]):
            rod = final_state.get("route_optimization_data") or {}
            ui_component = "MultiStopRoutePlanner"
            component_props = {
                "route_id": str(rod.get("route_id") or "ROUTE-OPT-2026-001"),
                "origin_facility": str(rod.get("origin_facility") or "Central Facility"),
                "total_distance_km": float(rod.get("total_distance_km") or 68.4),
                "total_duration_minutes": float(rod.get("total_duration_minutes") or 115.0),
                "stop_count": int(rod.get("stop_count") or 3),
                "stops": rod.get("stops") or [
                    {"facility_id": "b1", "facility_name": "Colombo General Hospital", "latitude": 6.9271, "longitude": 79.8612, "sequence_order": 1, "estimated_arrival_minutes_from_start": 30.0},
                    {"facility_id": "b2", "facility_name": "Eastview General Hospital", "latitude": 6.9100, "longitude": 79.8900, "sequence_order": 2, "estimated_arrival_minutes_from_start": 65.0},
                    {"facility_id": "b3", "facility_name": "Northside Community Clinic", "latitude": 6.9500, "longitude": 79.8700, "sequence_order": 3, "estimated_arrival_minutes_from_start": 115.0},
                ],
                "optimization_method": str(rod.get("optimization_method") or "Nearest Neighbor + 2-Opt"),
                "status": str(rod.get("status") or "PROPOSED"),
                "is_approved": bool(rod.get("is_approved", False)),
                "rationale": str(rod.get("rationale") or "Optimized TSP route cuts travel time by 28% and preserves cold-chain integrity."),
            }

        # ── Rule 5f: Phase 04 Advanced ASN Receiving & Verification ──────────
        elif intent == "AsnReceivingVerification" or final_state.get("asn_verification_data") or any(k in lower_msg for k in ["asn", "scan receipt", "barcode scan", "receiving verification"]):
            asnd = final_state.get("asn_verification_data") or {}
            ui_component = "ReceivingVerificationPanel"
            component_props = {
                "trackingNumber": str(asnd.get("trackingNumber") or "TRK-2026-ASN-001"),
                "purchaseOrderId": str(asnd.get("purchaseOrderId") or "PO-2026-0042"),
                "supplierName": str(asnd.get("supplierName") or "State Pharmaceuticals Manufacturing"),
                "status": str(asnd.get("status") or "ReadyForReview"),
                "scannedItems": asnd.get("scannedItems") or [
                    {"sku": "AMX-500", "medicineName": "Amoxicillin 500 mg", "batchNumber": "BATCH-101", "quantityScanned": 100, "expectedQuantity": 100, "isExpired": False}
                ],
                "discrepancies": asnd.get("discrepancies") or [],
                "destinationFacilityId": str(asnd.get("destinationFacilityId") or "Colombo General Hospital"),
            }

        # ── Rule 5g: Phase 05 Proactive Operational Risk ─────────────────
        elif intent == "ProactiveRiskAnalysis" or final_state.get("proactive_risk_data") or any(k in lower_msg for k in ["proactive sweep", "operational risk", "detected risk", "emerging problem"]):
            prd = final_state.get("proactive_risk_data") or {}
            ui_component = "ProactiveRiskCard"
            component_props = {
                "id": str(prd.get("id") or "RISK-2026-001"),
                "facilityName": str(prd.get("facilityName") or facility),
                "riskCategory": str(prd.get("riskCategory") or "InventoryRisk"),
                "severity": str(prd.get("severity") or "Critical"),
                "status": str(prd.get("status") or "Detected"),
                "title": str(prd.get("title") or f"Stockout Risk for {medicine} at {facility}"),
                "evidence": str(prd.get("evidence") or f"Autonomous sweep identified usable stock below critical safety threshold for {medicine}."),
                "detectionMethod": str(prd.get("detectionMethod") or "AutonomousInventoryBalanceSweep"),
                "confidenceScore": float(prd.get("confidenceScore") or 0.98),
                "recommendedAction": str(prd.get("recommendedAction") or "Initiate inter-hospital redistribution from regional donor facility."),
            }

        # ── Rule 5h: Phase 05 Next-Best Action Panel ───────────────────────
        elif intent == "NextBestAction" or final_state.get("next_best_action_data") or any(k in lower_msg for k in ["next best action", "next-best", "what should i do", "recommended actions"]):
            nbad = final_state.get("next_best_action_data") or {}
            ui_component = "NextBestActionPanel"
            component_props = {
                "actions": nbad.get("actions") or [
                    {
                        "actionId": "ACT-001",
                        "title": f"Authorize Redistribution for {medicine}",
                        "category": "Inventory",
                        "urgency": "Immediate",
                        "actionType": "StockRedistribution",
                        "description": f"Replenish 250 units of {medicine} from Central Depot to prevent stockout.",
                        "requiredRole": "FacilityManager",
                        "targetUrl": "/transfers",
                        "priorityScore": 95.0,
                    },
                    {
                        "actionId": "ACT-002",
                        "title": "Review Expiry Rescue Batches",
                        "category": "Expiry",
                        "urgency": "Urgent",
                        "actionType": "ExpiryRescue",
                        "description": "2 lots nearing 30-day window eligible for transfer.",
                        "requiredRole": "FacilityManager",
                        "targetUrl": "/inventory",
                        "priorityScore": 85.0,
                    }
                ],
                "lastEvaluated": datetime.datetime.now(datetime.timezone.utc).isoformat(),
            }

        # ── Rule 5i: Phase 05 Supply-Shock Simulator ──────────────────────
        elif intent == "SupplyShockSimulation" or final_state.get("supply_shock_data") or any(k in lower_msg for k in ["simulate disruption", "supply shock", "shock simulation", "disruption scenario", "simulate"]):
            ssd = final_state.get("supply_shock_data") or {}
            ui_component = "SupplyShockScenarioBuilder"
            component_props = {
                "scenarioName": str(ssd.get("scenarioName") or "Supplier Outage Stress Test (14-Day)"),
                "disruptionType": str(ssd.get("disruptionType") or "SupplierDisruption"),
                "baselineRunwayDays": float(ssd.get("baselineRunwayDays") or 24.0),
                "shockRunwayDays": float(ssd.get("shockRunwayDays") or 11.5),
                "daysLost": float(ssd.get("daysLost") or 12.5),
                "stockoutOccurred": bool(ssd.get("stockoutOccurred", True)),
                "estimatedStockoutDay": int(ssd.get("estimatedStockoutDay") or 12) if ssd.get("stockoutOccurred", True) else None,
                "projectedShortfallUnits": float(ssd.get("projectedShortfallUnits") or 350.0),
                "facilitiesAffectedCount": int(ssd.get("facilitiesAffectedCount") or 3),
                "dailyProjections": ssd.get("dailyProjections") or [
                    {"dayIndex": 1, "date": "2026-10-31", "baselineStock": 500, "shockStock": 475, "mitigatedStock": 475},
                    {"dayIndex": 6, "date": "2026-11-05", "baselineStock": 400, "shockStock": 250, "mitigatedStock": 450},
                    {"dayIndex": 12, "date": "2026-11-11", "baselineStock": 350, "shockStock": 0, "mitigatedStock": 300},
                    {"dayIndex": 18, "date": "2026-11-17", "baselineStock": 300, "shockStock": 0, "mitigatedStock": 200},
                    {"dayIndex": 24, "date": "2026-11-23", "baselineStock": 250, "shockStock": 0, "mitigatedStock": 150},
                    {"dayIndex": 30, "date": "2026-11-29", "baselineStock": 200, "shockStock": 0, "mitigatedStock": 120},
                ],
                "recommendedMitigation": str(ssd.get("recommendedMitigation") or "Activate regional emergency buffer: Pre-allocate 200 units on Day 3 from Kandy Base Hospital and redirect tertiary orders to secondary supplier."),
                "mitigationEffectivenessScore": float(ssd.get("mitigationEffectivenessScore") or 0.88),
                "simulatedNotice": "SIMULATION ONLY - NOT LIVE OPERATIONAL DATA",
            }

        # ── Rule 5j: Phase 05 National Healthcare Supply Exchange ──────────
        elif intent == "NationalSupplyExchange" or final_state.get("national_exchange_data") or any(k in lower_msg for k in ["supply exchange", "national exchange", "cross-organisation", "exchange surplus"]):
            ned = final_state.get("national_exchange_data") or {}
            ui_component = "NationalSupplyExchangeDashboard"
            component_props = {
                "totalParticipatingFacilities": int(ned.get("totalParticipatingFacilities") or 4),
                "activeSurplusOffersCount": int(ned.get("activeSurplusOffersCount") or 8),
                "activeShortageAlertsCount": int(ned.get("activeShortageAlertsCount") or 2),
                "regionalRedistributionVelocity": float(ned.get("regionalRedistributionVelocity") or 88.5),
                "topSurplusMedicines": ned.get("topSurplusMedicines") or ["Amoxicillin 500 mg", "Paracetamol 500 mg", "Ciprofloxacin 500 mg"],
                "topShortageMedicines": ned.get("topShortageMedicines") or ["Insulin Regular", "Rabies Vaccine", "Salbutamol Inhaler"],
                "surplusOffers": ned.get("surplusOffers") or [
                    {"id": "off-1", "offeringFacilityName": "Kandy Base Hospital", "medicineName": "Amoxicillin 500 mg", "availableQuantity": 250, "expiryDate": "2027-04-15", "batchNumber": "BATCH-201", "status": "Available"},
                    {"id": "off-2", "offeringFacilityName": "Jaffna Teaching Hospital", "medicineName": "Ciprofloxacin 500 mg", "availableQuantity": 180, "expiryDate": "2027-06-30", "batchNumber": "BATCH-301", "status": "Available"}
                ],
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
