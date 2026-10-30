"""Phase 03 Tests: OpenUI-Powered Generative Intelligent UI Engine.

Tests:
1. Structured response schema validation & component allowlisting
2. Pydantic property models for all 6 Aserona UI archetypes
3. OpenUI Lang serialization & syntax compliance
4. Contextual archetype selection & follow-up chip generation
5. Security safeguards: unknown component rejection, prompt injection immunity
6. Graceful fallbacks for partial specialist results and agent failures
"""

import pytest
from pydantic import ValidationError

from aserona_agents.orchestration.ui_engine import (
    ALLOWED_UI_COMPONENTS,
    SCHEMA_VERSION,
    ContextualFollowUpsProps,
    DualSignatureModalProps,
    ExpiryBatchTableProps,
    MedicineStockCardProps,
    MultiFacilityCatalogueViewProps,
    OpenUILangSerializer,
    ResponseMetadata,
    StructuredUIResponse,
    TransferLiveMapProps,
    UIEngine,
)


# ─── 1. Schema Validation & Component Allowlist ────────────────────────────────

class TestOpenUIContract:
    def test_allowlist_contains_all_six_archetypes(self):
        expected = {
            "MedicineStockCard",
            "MultiFacilityCatalogueView",
            "TransferLiveMap",
            "DualSignatureModal",
            "ExpiryBatchTable",
            "ContextualFollowUps",
        }
        assert expected.issubset(ALLOWED_UI_COMPONENTS)
        assert len(ALLOWED_UI_COMPONENTS) >= 6

    def test_valid_structured_response(self):
        resp = StructuredUIResponse(
            schema_version="1.0",
            message="Stock level verified.",
            response_type="openui",
            ui_component="MedicineStockCard",
            openui_lang='root = MedicineStockCard("Paracetamol 500 mg", "Central Facility", 100, 100, 0, 0, 50, "units", "NORMAL", null, null, [], [])',
            component_props={
                "medicine": "Paracetamol 500 mg",
                "facility": "Central Facility",
                "available_stock": 100,
                "stock_on_hand": 100,
                "minimum_stock_threshold": 50,
            },
            follow_up_chips=["Forecast 30-day demand"],
            response_metadata=ResponseMetadata(status="success"),
        )
        assert resp.ui_component == "MedicineStockCard"
        assert resp.response_type == "openui"

    def test_text_only_response_allows_none_component(self):
        resp = StructuredUIResponse(
            schema_version="1.0",
            message="Hello! How can I help with your inventory?",
            response_type="plain_text",
            ui_component=None,
            openui_lang=None,
            component_props=None,
        )
        assert resp.ui_component is None
        assert resp.component_props is None

    def test_unknown_component_rejected(self):
        with pytest.raises(ValidationError) as exc:
            StructuredUIResponse(
                schema_version="1.0",
                message="Malicious payload",
                ui_component="ArbitraryRemoteCodeExecution",
                component_props={},
            )
        assert "Unknown UI component" in str(exc.value)

    def test_invalid_component_props_rejected(self):
        """Negative available_stock must be rejected by Pydantic validation."""
        with pytest.raises(ValidationError) as exc:
            StructuredUIResponse(
                schema_version="1.0",
                message="Invalid negative stock",
                ui_component="MedicineStockCard",
                component_props={
                    "medicine": "Paracetamol",
                    "facility": "Central",
                    "available_stock": -50,  # Invalid: ge=0 required
                    "stock_on_hand": 100,
                    "minimum_stock_threshold": 50,
                },
            )
        assert "available_stock" in str(exc.value)


# ─── 2. All 6 Archetypes Property Validation ──────────────────────────────────

class TestComponentArchetypeProps:
    def test_medicine_stock_card_props(self):
        props = MedicineStockCardProps(
            medicine="Amoxicillin 250 mg",
            facility="Colombo General Hospital",
            available_stock=420.0,
            stock_on_hand=500.0,
            reserved_stock=80.0,
            quarantined_stock=0.0,
            minimum_stock_threshold=150.0,
            unit="capsules",
            stock_status="NORMAL",
        )
        assert props.medicine == "Amoxicillin 250 mg"
        assert props.available_stock == 420.0

    def test_multi_facility_catalogue_props(self):
        props = MultiFacilityCatalogueViewProps(
            items=[
                {"name": "Paracetamol 500 mg", "total_stock": 1000, "min_stock": 200, "status": "Adequate", "facilities_count": 3, "unit": "tablets"}
            ],
            total_medicines=1,
            active_facilities=3,
            above_threshold_count=1,
            below_threshold_count=0,
        )
        assert len(props.items) == 1
        assert props.total_medicines == 1

    def test_transfer_live_map_props(self):
        props = TransferLiveMapProps(
            transfer_id="TR-2026-001",
            source_facility_name="Central Facility",
            source_coords=[6.9319, 79.8478],
            destination_facility_name="Colombo General Hospital",
            destination_coords=[6.9271, 79.8612],
            distance_km=34.2,
            duration_minutes=45.0,
            status="IN_TRANSIT",
            is_simulated=True,
        )
        assert props.source_coords == [6.9319, 79.8478]
        assert props.is_simulated is True

    def test_transfer_live_map_invalid_gps_rejected(self):
        with pytest.raises(ValidationError):
            TransferLiveMapProps(
                source_facility_name="Central Facility",
                source_coords=[999.0, 79.8478],  # Latitude > 90 must fail
                destination_facility_name="Colombo General Hospital",
                destination_coords=[6.9271, 79.8612],
            )

    def test_dual_signature_modal_props(self):
        props = DualSignatureModalProps(
            action_type="StockTransferApproval",
            medicine_name="Paracetamol 500 mg",
            quantity=200.0,
            unit="tablets",
            source_facility="Central Facility",
            destination_facility="Colombo General Hospital",
            primary_role="FacilityManager",
            secondary_role="Pharmacist",
            status="PENDING",
        )
        assert props.quantity == 200.0
        assert "FacilityManager" in props.required_roles

    def test_expiry_batch_table_props(self):
        props = ExpiryBatchTableProps(
            medicine="Amoxicillin 250 mg",
            window_days=90,
            expiring_batches=[
                {
                    "batch_number": "BAT-2024-001",
                    "medicine": "Amoxicillin 250 mg",
                    "facility": "Central Facility",
                    "quantity": 100,
                    "expiry_date": "2026-11-15",
                    "days_to_expiry": 16,
                    "condition": "CRITICAL",
                }
            ],
            total_expiring=1,
            critical_count=1,
            batches_scanned=25,
        )
        assert props.total_expiring == 1
        assert props.window_days == 90

    def test_contextual_follow_ups_props(self):
        props = ContextualFollowUpsProps(
            intent="InventoryAudit",
            medicine="Paracetamol 500 mg",
            facility="Central Facility",
            chips=["Check stock at Kandy", "Forecast 30-day demand"],
        )
        assert len(props.chips) == 2


# ─── 3. OpenUI Lang Serializer Tests ──────────────────────────────────────────

class TestOpenUILangSerializer:
    def test_serialize_medicine_stock_card(self):
        props = {
            "medicine": "Paracetamol 500 mg",
            "facility": "Central Facility",
            "available_stock": 450,
            "stock_on_hand": 500,
            "reserved_stock": 50,
            "quarantined_stock": 0,
            "minimum_stock_threshold": 100,
            "unit": "tablets",
            "stock_status": "NORMAL",
        }
        lang = OpenUILangSerializer.serialize("MedicineStockCard", props)
        assert lang.startswith("root = MedicineStockCard(")
        assert '"Paracetamol 500 mg"' in lang
        assert '"Central Facility"' in lang
        assert "450" in lang

    def test_serialize_transfer_live_map(self):
        props = {
            "transfer_id": "TR-101",
            "source_facility_name": "Central Facility",
            "source_coords": [6.93, 79.84],
            "destination_facility_name": "Colombo General",
            "destination_coords": [6.92, 79.86],
            "distance_km": 34.2,
            "duration_minutes": 45.0,
            "status": "IN_TRANSIT",
            "is_simulated": True,
        }
        lang = OpenUILangSerializer.serialize("TransferLiveMap", props)
        assert lang.startswith("root = TransferLiveMap(")
        assert '"TR-101"' in lang
        assert "[6.93, 79.84]" in lang
        assert "true" in lang

    def test_serialize_unknown_component_raises(self):
        with pytest.raises(ValueError):
            OpenUILangSerializer.serialize("UnknownHack", {})


# ─── 4. UIEngine Archetype Selection ──────────────────────────────────────────

class TestUIEngineSelection:
    def test_single_medicine_inventory_selects_stock_card(self):
        state = {
            "intent": "InventoryAudit",
            "parameters": {"medicine_name": "Paracetamol 500 mg", "facility_name": "Colombo General Hospital"},
            "inventory_data": {
                "medicine": "Paracetamol 500 mg",
                "facility": "Colombo General Hospital",
                "available_stock": 350,
                "stock_on_hand": 400,
                "reserved_stock": 50,
                "minimum_stock_threshold": 100,
            },
            "status": "SUCCESS",
        }
        resp = UIEngine.generate_ui_response(state, "Stock is adequate.")
        assert resp["ui_component"] == "MedicineStockCard"
        assert resp["response_type"] == "openui"
        assert resp["openui_lang"] is not None
        assert "Paracetamol 500 mg" in resp["openui_lang"]

    def test_catalogue_query_selects_catalogue_view(self):
        state = {
            "intent": "CatalogueQuery",
            "inventory_data": {
                "catalogue": [
                    {"name": "Paracetamol 500 mg", "total_stock": 1000, "min_stock": 100, "status": "Adequate"}
                ],
                "total_medicines": 1,
            },
            "status": "SUCCESS",
        }
        resp = UIEngine.generate_ui_response(state, "Catalogue list:")
        assert resp["ui_component"] == "MultiFacilityCatalogueView"
        assert resp["response_type"] == "openui"

    def test_tracking_query_selects_transfer_live_map(self):
        state = {
            "intent": "DeliveryTracking",
            "parameters": {"facility_name": "Colombo General Hospital", "transfer_id": "TR-2026-001"},
            "status": "SUCCESS",
        }
        resp = UIEngine.generate_ui_response(state, "Tracking transfer vehicle en route.")
        assert resp["ui_component"] == "TransferLiveMap"
        assert resp["response_type"] == "openui"
        assert "TransferLiveMap" in resp["openui_lang"]

    def test_approval_required_selects_dual_signature_modal(self):
        state = {
            "intent": "StockRedistribution",
            "requires_approval": True,
            "approval_type": "StockTransferApproval",
            "redistribution_proposal": {
                "donor_facility": "Central Facility",
                "target_facility": "Colombo General Hospital",
                "quantity": 200,
            },
            "parameters": {"medicine_name": "Paracetamol 500 mg"},
            "status": "SUCCESS",
        }
        resp = UIEngine.generate_ui_response(state, "Requires dual signature authorization.")
        assert resp["ui_component"] == "DualSignatureModal"
        assert resp["response_type"] == "openui"

    def test_expiry_audit_selects_expiry_batch_table(self):
        state = {
            "intent": "ExpiryAudit",
            "inventory_data": {
                "expiry_audit": True,
                "window_days": 90,
                "expiring_batches": [
                    {"batch_number": "B01", "medicine": "Amox", "facility": "Central", "quantity": 50, "expiry_date": "2026-11-01", "days_to_expiry": 2}
                ],
            },
            "status": "SUCCESS",
        }
        resp = UIEngine.generate_ui_response(state, "Expiring lots audit.")
        assert resp["ui_component"] == "ExpiryBatchTable"
        assert resp["response_type"] == "openui"

    def test_conversational_greeting_is_text_only(self):
        state = {
            "intent": "Greeting",
            "status": "SUCCESS",
        }
        resp = UIEngine.generate_ui_response(state, "Hello! I am your Aserona Clinical Supply Coordinator.")
        assert resp["ui_component"] is None
        assert resp["response_type"] == "plain_text"
        assert resp["openui_lang"] is None

    def test_partial_response_metadata_flagged(self):
        state = {
            "intent": "InventoryAudit",
            "inventory_data": {"medicine": "Paracetamol 500 mg", "available_stock": 100, "stock_on_hand": 100, "minimum_stock_threshold": 50},
            "errors": ["External demand forecast specialist timed out."],
            "status": "PARTIAL",
        }
        resp = UIEngine.generate_ui_response(state, "Stock verified, forecast unavailable.")
        assert resp["response_metadata"]["is_partial"] is True
        assert resp["response_metadata"]["status"] == "partial"

