"""Tests for Phase 04 Capabilities & UI Engine in Aserona Agent Service."""

import pytest
from aserona_agents.orchestration.ui_engine import (
    ALLOWED_UI_COMPONENTS,
    OpenUILangSerializer,
    StructuredUIResponse,
    UIEngine,
    ExpiryRescueRecommendationCardProps,
    SafetyStockAnalysisPanelProps,
    ColdChainAlertCardProps,
    MultiStopRoutePlannerProps,
    ReceivingVerificationPanelProps,
)


def test_allowed_ui_components_contains_phase4():
    """Verify that all Phase 04 archetypes are registered in the allowlist."""
    assert "ExpiryRescueRecommendationCard" in ALLOWED_UI_COMPONENTS
    assert "SafetyStockAnalysisPanel" in ALLOWED_UI_COMPONENTS
    assert "ColdChainAlertCard" in ALLOWED_UI_COMPONENTS
    assert "MultiStopRoutePlanner" in ALLOWED_UI_COMPONENTS
    assert "ReceivingVerificationPanel" in ALLOWED_UI_COMPONENTS


def test_expiry_rescue_props_validation():
    """Verify validation of ExpiryRescueRecommendationCardProps."""
    props = ExpiryRescueRecommendationCardProps(
        recommendation_id="REC-001",
        medicine_code="AMX-500",
        medicine_name="Amoxicillin 500 mg",
        batch_number="BATCH-101",
        days_until_expiry=18,
        risk_category="CRITICAL",
        source_facility="Colombo General Hospital",
        destination_facility="Kandy Base Hospital",
        recommended_quantity=300,
        estimated_transit_hours=3.5,
        remaining_shelf_life_days=17,
        wastage_units_avoided=300,
        rationale="Urgent rescue before expiration.",
    )
    assert props.medicine_code == "AMX-500"
    assert props.risk_category == "CRITICAL"


def test_safety_stock_props_validation():
    """Verify validation of SafetyStockAnalysisPanelProps."""
    props = SafetyStockAnalysisPanelProps(
        facility_name="Colombo General Hospital",
        medicine_name="Paracetamol 500 mg",
        current_on_hand=500,
        current_reserved=50,
        current_quarantined=100,
        available_stock=350,  # 500 - 50 - 100
        average_daily_demand=40,
        lead_time_days=5,
        service_level_pct=95.0,
        safety_stock_units=85,
        reorder_point=285,
        expected_incoming=100,
        days_of_stock_remaining=8.75,
        replenishment_required=False,
        recommended_action="SUFFICIENT",
        confidence_score=0.95,
    )
    assert props.available_stock == 350
    assert props.current_quarantined == 100


def test_cold_chain_props_validation():
    """Verify validation of ColdChainAlertCardProps."""
    props = ColdChainAlertCardProps(
        facility_name="Central Depot",
        medicine_name="Insulin Regular",
        batch_number="BATCH-102",
        storage_zone="Fridge-B",
        recorded_temperature=9.8,
        min_threshold=2.0,
        max_threshold=8.0,
        is_excursion=True,
        telemetry_source="LiveSensor",
        quarantine_status="QUARANTINED",
        alert_severity="CRITICAL",
        notes="High temp breach detected by live IoT sensor.",
    )
    assert props.is_excursion is True
    assert props.quarantine_status == "QUARANTINED"


def test_multi_stop_route_props_validation():
    """Verify validation of MultiStopRoutePlannerProps."""
    props = MultiStopRoutePlannerProps(
        route_id="ROUTE-001",
        origin_facility="Central Depot",
        total_distance_km=75.5,
        total_duration_minutes=120.0,
        stop_count=2,
        stops=[
            {"facility_name": "Clinic A", "sequence_order": 1},
            {"facility_name": "Clinic B", "sequence_order": 2},
        ],
        optimization_method="Nearest Neighbor + 2-Opt",
        status="PROPOSED",
        is_approved=False,
        rationale="Optimized distribution sequence minimizing transit duration.",
    )
    assert props.stop_count == 2
    assert props.status == "PROPOSED"


def test_receiving_verification_props_validation():
    """Verify validation of ReceivingVerificationPanelProps."""
    props = ReceivingVerificationPanelProps(
        trackingNumber="TRK-9999",
        purchaseOrderId="PO-500",
        supplierName="PharmaCorp",
        status="ReadyForReview",
        scannedItems=[
            {"sku": "AMX-500", "batchNumber": "BATCH-101", "quantityScanned": 50}
        ],
        discrepancies=[],
        destinationFacilityId="Colombo General Hospital",
    )
    assert props.trackingNumber == "TRK-9999"


def test_openui_lang_serializer_phase4():
    """Verify serialization to OpenUI Lang for all Phase 04 components."""
    # 1. Expiry Rescue
    code = OpenUILangSerializer.serialize(
        "ExpiryRescueRecommendationCard",
        {
            "medicine_code": "AMX-500",
            "medicine_name": "Amoxicillin 500 mg",
            "batch_number": "BATCH-101",
            "days_until_expiry": 20,
            "risk_category": "CRITICAL",
            "source_facility": "Hospital A",
            "destination_facility": "Hospital B",
            "recommended_quantity": 100,
            "estimated_transit_hours": 2.0,
            "remaining_shelf_life_days": 19,
            "wastage_units_avoided": 100,
            "rationale": "Redistribute to prevent expiry",
        },
    )
    assert "root = ExpiryRescueRecommendationCard(" in code
    assert '"AMX-500"' in code

    # 2. Safety Stock
    code2 = OpenUILangSerializer.serialize(
        "SafetyStockAnalysisPanel",
        {
            "facility_name": "Hospital A",
            "medicine_name": "Paracetamol",
            "current_on_hand": 100,
            "available_stock": 80,
            "average_daily_demand": 10,
            "lead_time_days": 5,
            "safety_stock_units": 30,
            "reorder_point": 80,
            "days_of_stock_remaining": 8,
        },
    )
    assert "root = SafetyStockAnalysisPanel(" in code2

    # 3. Cold Chain
    code3 = OpenUILangSerializer.serialize(
        "ColdChainAlertCard",
        {
            "facility_name": "Hospital A",
            "medicine_name": "Vaccine X",
            "storage_zone": "Chamber 1",
            "recorded_temperature": 11.2,
            "min_threshold": 2.0,
            "max_threshold": 8.0,
            "is_excursion": True,
        },
    )
    assert "root = ColdChainAlertCard(" in code3

    # 4. Multi-stop Route
    code4 = OpenUILangSerializer.serialize(
        "MultiStopRoutePlanner",
        {
            "route_id": "R-1",
            "origin_facility": "Hub",
            "total_distance_km": 50.0,
            "total_duration_minutes": 90.0,
            "stop_count": 2,
            "rationale": "2-opt TSP",
        },
    )
    assert "root = MultiStopRoutePlanner(" in code4

    # 5. Receiving
    code5 = OpenUILangSerializer.serialize(
        "ReceivingVerificationPanel",
        {
            "trackingNumber": "TRK-1",
            "purchaseOrderId": "PO-1",
            "supplierName": "Supplier A",
            "destinationFacilityId": "Hospital A",
        },
    )
    assert "root = ReceivingVerificationPanel(" in code5


def test_ui_engine_generates_phase4_expiry_rescue():
    """Verify UIEngine automatically resolves ExpiryRescue intent."""
    state = {
        "intent": "ExpiryRescue",
        "parameters": {"medicine_name": "Amoxicillin 500 mg"},
        "expiry_rescue_data": {
            "medicine_code": "AMX-500",
            "batch_number": "BATCH-101",
            "days_until_expiry": 22,
            "recommended_quantity": 200,
        },
    }
    resp = UIEngine.generate_ui_response(state, "Please run an expiry rescue analysis")
    assert resp["ui_component"] == "ExpiryRescueRecommendationCard"
    assert resp["response_type"] == "openui"
    assert "root = ExpiryRescueRecommendationCard(" in resp["openui_lang"]


def test_ui_engine_generates_phase4_cold_chain_alert():
    """Verify UIEngine resolves ColdChainMonitoring intent."""
    state = {
        "intent": "ColdChainMonitoring",
        "cold_chain_data": {
            "medicine_name": "Rabies Vaccine",
            "storage_zone": "Cold Unit 3",
            "recorded_temperature": 10.5,
            "is_excursion": True,
            "quarantine_status": "QUARANTINED",
            "alert_severity": "CRITICAL",
        },
    }
    resp = UIEngine.generate_ui_response(state, "Check cold chain temperature excursion")
    assert resp["ui_component"] == "ColdChainAlertCard"
    assert resp["response_type"] == "openui"
    assert "root = ColdChainAlertCard(" in resp["openui_lang"]


def test_security_rejects_unauthorized_component():
    """Verify that an unauthorized component identifier is rejected by StructuredUIResponse."""
    with pytest.raises(ValueError, match="Unknown UI component 'MaliciousScriptExec'"):
        StructuredUIResponse(
            schema_version="1.0",
            message="Test message",
            ui_component="MaliciousScriptExec",
            component_props={},
        )

