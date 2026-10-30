"""Tests for Phase 05 Autonomous Proactive Intelligence, Supply Shock Simulation & Exchange."""

import pytest
from aserona_agents.orchestration.ui_engine import (
    ALLOWED_UI_COMPONENTS,
    OpenUILangSerializer,
    StructuredUIResponse,
    UIEngine,
    ProactiveRiskCardProps,
    OperationalAlertTimelineProps,
    NextBestActionPanelProps,
    SupplyShockScenarioBuilderProps,
    NationalSupplyExchangeDashboardProps,
)


def test_allowed_ui_components_contains_phase5():
    """Verify that all Phase 05 archetypes are registered in the allowlist."""
    assert "ProactiveRiskCard" in ALLOWED_UI_COMPONENTS
    assert "OperationalAlertTimeline" in ALLOWED_UI_COMPONENTS
    assert "NextBestActionPanel" in ALLOWED_UI_COMPONENTS
    assert "SupplyShockScenarioBuilder" in ALLOWED_UI_COMPONENTS
    assert "NationalSupplyExchangeDashboard" in ALLOWED_UI_COMPONENTS
    assert len(ALLOWED_UI_COMPONENTS) == 16


def test_proactive_risk_card_props_validation():
    """Verify validation of ProactiveRiskCardProps."""
    props = ProactiveRiskCardProps(
        id="RISK-001",
        facilityName="Colombo General Hospital",
        riskCategory="InventoryRisk",
        severity="Critical",
        status="Detected",
        title="Critical Stockout Imminent",
        evidence="Usable stock 0 units against safety threshold 50.",
        detectionMethod="AutonomousInventoryBalanceSweep",
        confidenceScore=0.98,
        recommendedAction="Redistribute from regional donor.",
    )
    assert props.id == "RISK-001"
    assert props.severity == "Critical"


def test_next_best_action_props_validation():
    """Verify validation of NextBestActionPanelProps."""
    props = NextBestActionPanelProps(
        actions=[
            {
                "actionId": "ACT-1",
                "title": "Authorize Emergency Redistribution",
                "category": "Inventory",
                "urgency": "Immediate",
                "actionType": "StockRedistribution",
                "description": "Transfer 250 units from Central Depot.",
                "requiredRole": "FacilityManager",
                "targetUrl": "/transfers",
                "priorityScore": 95.0,
            }
        ],
        lastEvaluated="2026-10-30T10:00:00Z",
    )
    assert len(props.actions) == 1
    assert props.actions[0]["urgency"] == "Immediate"


def test_supply_shock_scenario_builder_props_validation():
    """Verify validation of SupplyShockScenarioBuilderProps."""
    props = SupplyShockScenarioBuilderProps(
        scenarioName="Two-Week Supplier Outage",
        disruptionType="SupplierDisruption",
        baselineRunwayDays=24.0,
        shockRunwayDays=11.5,
        daysLost=12.5,
        stockoutOccurred=True,
        estimatedStockoutDay=12,
        projectedShortfallUnits=350.0,
        facilitiesAffectedCount=3,
        dailyProjections=[
            {"dayIndex": 1, "date": "2026-10-31", "baselineStock": 500, "shockStock": 475, "mitigatedStock": 475}
        ],
        recommendedMitigation="Pre-allocate 200 units on Day 3 from Kandy Base Hospital.",
        mitigationEffectivenessScore=0.88,
        simulatedNotice="SIMULATION ONLY - NOT LIVE OPERATIONAL DATA",
    )
    assert props.stockoutOccurred is True
    assert props.estimatedStockoutDay == 12
    assert props.simulatedNotice == "SIMULATION ONLY - NOT LIVE OPERATIONAL DATA"


def test_national_supply_exchange_props_validation():
    """Verify validation of NationalSupplyExchangeDashboardProps."""
    props = NationalSupplyExchangeDashboardProps(
        totalParticipatingFacilities=5,
        activeSurplusOffersCount=12,
        activeShortageAlertsCount=3,
        regionalRedistributionVelocity=91.0,
        topSurplusMedicines=["Amoxicillin 500 mg", "Paracetamol 500 mg"],
        topShortageMedicines=["Insulin Regular"],
        surplusOffers=[
            {"id": "off-1", "medicineName": "Amoxicillin", "availableQuantity": 150}
        ],
    )
    assert props.totalParticipatingFacilities == 5
    assert props.activeSurplusOffersCount == 12


def test_openui_lang_serializer_phase5():
    """Verify serialization to OpenUI Lang for all Phase 05 components."""
    # 1. Proactive Risk Card
    c1 = OpenUILangSerializer.serialize(
        "ProactiveRiskCard",
        {
            "id": "RISK-1",
            "facilityName": "Colombo General Hospital",
            "riskCategory": "InventoryRisk",
            "severity": "Critical",
            "status": "Detected",
            "title": "Low Stock Alert",
            "evidence": "Stock below threshold",
            "detectionMethod": "AutonomousSweep",
            "confidenceScore": 0.95,
            "recommendedAction": "Redistribute",
        },
    )
    assert "root = ProactiveRiskCard(" in c1
    assert '"RISK-1"' in c1

    # 2. Operational Alert Timeline
    c2 = OpenUILangSerializer.serialize(
        "OperationalAlertTimeline",
        {
            "alerts": [{"id": "al-1", "title": "Cold room temp excursion"}],
            "sweepInterval": "Hourly",
        },
    )
    assert "root = OperationalAlertTimeline(" in c2

    # 3. Next Best Action Panel
    c3 = OpenUILangSerializer.serialize(
        "NextBestActionPanel",
        {
            "actions": [{"actionId": "ACT-1", "title": "Review PO"}],
            "lastEvaluated": "2026-10-30T10:00:00Z",
        },
    )
    assert "root = NextBestActionPanel(" in c3

    # 4. Supply Shock Scenario Builder
    c4 = OpenUILangSerializer.serialize(
        "SupplyShockScenarioBuilder",
        {
            "scenarioName": "Supplier Outage",
            "disruptionType": "SupplierDisruption",
            "baselineRunwayDays": 20.0,
            "shockRunwayDays": 10.0,
            "daysLost": 10.0,
            "stockoutOccurred": True,
            "estimatedStockoutDay": 10,
            "projectedShortfallUnits": 200.0,
            "facilitiesAffectedCount": 2,
            "recommendedMitigation": "Redistribute early",
            "mitigationEffectivenessScore": 0.85,
            "simulatedNotice": "SIMULATION ONLY - NOT LIVE OPERATIONAL DATA",
        },
    )
    assert "root = SupplyShockScenarioBuilder(" in c4
    assert '"SIMULATION ONLY - NOT LIVE OPERATIONAL DATA"' in c4

    # 5. National Supply Exchange Dashboard
    c5 = OpenUILangSerializer.serialize(
        "NationalSupplyExchangeDashboard",
        {
            "totalParticipatingFacilities": 6,
            "activeSurplusOffersCount": 10,
            "activeShortageAlertsCount": 2,
            "regionalRedistributionVelocity": 89.0,
            "topSurplusMedicines": ["Amoxicillin"],
            "topShortageMedicines": ["Insulin"],
        },
    )
    assert "root = NationalSupplyExchangeDashboard(" in c5


def test_ui_engine_generates_phase5_proactive_risk():
    """Verify UIEngine resolves ProactiveRiskAnalysis intent."""
    state = {
        "intent": "ProactiveRiskAnalysis",
        "parameters": {"facility_name": "Colombo General Hospital"},
        "proactive_risk_data": {
            "id": "RISK-501",
            "facilityName": "Colombo General Hospital",
            "riskCategory": "InventoryRisk",
            "severity": "Critical",
            "title": "Immediate Stockout Risk",
            "evidence": "Stock reached 0 units.",
        },
    }
    resp = UIEngine.generate_ui_response(state, "Show detected operational risks from proactive sweeps")
    assert resp["ui_component"] == "ProactiveRiskCard"
    assert resp["response_type"] == "openui"
    assert "root = ProactiveRiskCard(" in resp["openui_lang"]


def test_ui_engine_generates_phase5_supply_shock():
    """Verify UIEngine resolves SupplyShockSimulation intent."""
    state = {
        "intent": "SupplyShockSimulation",
        "supply_shock_data": {
            "scenarioName": "14-Day Disruption Test",
            "disruptionType": "SupplierDisruption",
            "baselineRunwayDays": 25.0,
            "shockRunwayDays": 12.0,
            "daysLost": 13.0,
            "stockoutOccurred": True,
            "estimatedStockoutDay": 12,
            "projectedShortfallUnits": 300.0,
            "facilitiesAffectedCount": 3,
            "recommendedMitigation": "Activate regional emergency buffer.",
        },
    }
    resp = UIEngine.generate_ui_response(state, "Simulate a two-week supplier disruption")
    assert resp["ui_component"] == "SupplyShockScenarioBuilder"
    assert resp["response_type"] == "openui"
    assert "root = SupplyShockScenarioBuilder(" in resp["openui_lang"]
    assert "SIMULATION ONLY - NOT LIVE OPERATIONAL DATA" in resp["openui_lang"]


def test_ui_engine_generates_phase5_national_exchange():
    """Verify UIEngine resolves NationalSupplyExchange intent."""
    state = {
        "intent": "NationalSupplyExchange",
        "national_exchange_data": {
            "totalParticipatingFacilities": 4,
            "activeSurplusOffersCount": 6,
            "activeShortageAlertsCount": 2,
        },
    }
    resp = UIEngine.generate_ui_response(state, "Open national healthcare supply exchange dashboard")
    assert resp["ui_component"] == "NationalSupplyExchangeDashboard"
    assert resp["response_type"] == "openui"
    assert "root = NationalSupplyExchangeDashboard(" in resp["openui_lang"]

