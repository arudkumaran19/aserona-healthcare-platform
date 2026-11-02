"""Unit tests for newly implemented Aserona specialized sub-agents."""

import pytest
from unittest.mock import AsyncMock

from aserona_agents.agents.cold_chain_agent import ColdChainAgent
from aserona_agents.agents.recall_containment_agent import RecallContainmentAgent
from aserona_agents.agents.formulary_agent import FormularyAgent
from aserona_agents.agents.epidemic_foresight_agent import EpidemicForesightAgent
from aserona_agents.agents.supplier_risk_agent import SupplierRiskAgent


@pytest.mark.asyncio
async def test_cold_chain_agent_normal():
    agent = ColdChainAgent()
    readings = [4.5, 5.0, 4.8]
    assessment = await agent.evaluate_batch(
        batch_number="LOT-VAX-001",
        facility_id="FAC-COLD-01",
        readings_celsius=readings,
    )
    assert assessment.batch_number == "LOT-VAX-001"
    assert assessment.status == "NORMAL"
    assert assessment.action == "ACCEPT"
    assert assessment.total_telemetry_points == 3
    assert "clinical" in assessment.non_clinical_disclaimer.lower()


@pytest.mark.asyncio
async def test_cold_chain_agent_freezing_excursion():
    agent = ColdChainAgent()
    # 4 readings of -2.0 C at 5 min interval = 20 mins of freezing (<0.0 C for >= 15 mins)
    readings = [-2.0, -2.0, -2.0, -2.0]
    assessment = await agent.evaluate_batch(
        batch_number="LOT-VAX-FREEZE",
        facility_id="FAC-COLD-02",
        readings_celsius=readings,
        sample_interval_minutes=5,
    )
    assert assessment.action == "MANDATORY_QUARANTINE"
    assert "denaturing" in assessment.reasoning.lower()


@pytest.mark.asyncio
async def test_cold_chain_agent_empty_readings():
    agent = ColdChainAgent()
    assessment = await agent.evaluate_batch(
        batch_number="LOT-EMPTY",
        facility_id="FAC-COLD-03",
        readings_celsius=[],
    )
    assert assessment.status == "NO_DATA"
    assert assessment.action == "INVESTIGATE"
    assert assessment.total_telemetry_points == 0


@pytest.mark.asyncio
async def test_recall_containment_agent_active_blast():
    agent = RecallContainmentAgent()
    exposed = [
        {"facility_id": "HOSPITAL-NORTH", "facility_name": "North Hospital", "units_on_hand": 10, "storage_location": "Depot 1", "is_frozen": True},
        {"facility_id": "CLINIC-EAST", "facility_name": "East Clinic", "units_on_hand": 5, "storage_location": "Depot 2", "is_frozen": True},
    ]
    depot = {"facility_id": "DEPOT-QUARANTINE-CENTRAL", "facility_name": "Central Quarantine"}
    plan = await agent.execute_containment(
        recall_id="REC-2026-001",
        target_lot_number="LOT-CONTAM-99",
        target_gtin="00301234567890",
        exposed_facilities_data=exposed,
        central_depot=depot,
    )
    assert plan.target_lot_number == "LOT-CONTAM-99"
    assert plan.total_units_quarantined == 15
    assert plan.affected_facility_count == 2
    assert plan.reverse_manifest_id is not None
    assert len(plan.reverse_legs) == 2
    assert len(plan.action_items) >= 2


@pytest.mark.asyncio
async def test_recall_containment_agent_zero_match():
    agent = RecallContainmentAgent()
    plan = await agent.execute_containment(
        recall_id="REC-2026-002",
        target_lot_number="LOT-NOT-FOUND",
        target_gtin="00301234567890",
        exposed_facilities_data=[],
    )
    assert plan.total_units_quarantined == 0
    assert plan.affected_facility_count == 0
    assert plan.reverse_manifest_id is None


@pytest.mark.asyncio
async def test_formulary_agent_lookup_and_conversion():
    agent = FormularyAgent()
    rec = await agent.find_equivalents(
        medicine_id="MED-AMX-500",
        needed_quantity=100,
        source_strength_mg=500.0,
        target_strength_mg=250.0,
    )
    assert rec.origin_medicine_id == "MED-AMX-500"
    assert rec.candidates_count >= 1
    assert rec.conversion_calculation is not None
    assert rec.conversion_calculation["target_quantity_needed"] == 200
    assert "clinical" in rec.non_clinical_disclaimer.lower()


@pytest.mark.asyncio
async def test_formulary_agent_unknown():
    agent = FormularyAgent()
    rec = await agent.find_equivalents(medicine_id="MED-NONEXISTENT")
    assert rec.candidates_count == 0
    assert rec.active_ingredient == "UNKNOWN"


@pytest.mark.asyncio
async def test_epidemic_foresight_agent():
    agent = EpidemicForesightAgent()
    depots = [
        {"facility_id": "depot-test", "facility_name": "Regional Depot", "available_surplus": 2000, "local_daily_burn": 10.0, "distance_km": 40.0}
    ]
    brief = await agent.evaluate_surge(
        disease_profile="VECTOR_BORNE_DENGUE",
        baseline_daily_consumption=25.0,
        current_stock=150,
        r0=2.4,
        outbreak_day=5,
        regional_depots=depots,
    )
    assert brief.disease_profile == "VECTOR_BORNE_DENGUE"
    assert brief.effective_r0 == 2.4
    assert brief.days_to_stockout < 10.0
    assert len(brief.recommendations) >= 1


@pytest.mark.asyncio
async def test_supplier_risk_agent_high_risk_dual_sourcing():
    agent = SupplierRiskAgent()
    mock_backend = AsyncMock()
    mock_backend.get_supplier_performance = AsyncMock(return_value={
        "supplierId": "sup-flaky",
        "supplierName": "Volatile Logistics Corp",
        "statedLeadTimeDays": 7,
        "totalOrders": 10,
        "completedDeliveries": 8,
        "onTimeDeliveries": 4,
        "onTimeDeliveryRate": 0.50,
        "averageLeadTimeDays": 12.0,
        "leadTimeVarianceDays": 5.0,
        "fulfillmentRate": 0.80,
        "cancelledOrders": 2,
        "riskTier": "HIGH",
        "dataQualityCaveats": ["High variance in delivery window."],
    })

    eval_result = await agent.evaluate_supplier(
        supplier_id="sup-flaky",
        procurement_backend=mock_backend,
        planned_order_quantity=1000,
        backup_supplier_id="sup-backup-01",
    )
    assert eval_result.supplier_id == "sup-flaky"
    assert eval_result.risk_tier == "HIGH"
    assert eval_result.is_reliable is False
    assert eval_result.dual_sourcing_recommendation is not None
    assert eval_result.dual_sourcing_recommendation.primary_share_pct == 40.0
    assert eval_result.dual_sourcing_recommendation.secondary_share_pct == 60.0
    assert eval_result.dual_sourcing_recommendation.primary_order_quantity == 400
    assert eval_result.dual_sourcing_recommendation.secondary_order_quantity == 600
