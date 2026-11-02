import pytest
from unittest.mock import AsyncMock
from aserona_agents.agents.cold_chain_agent import ColdChainAgent, ColdChainAssessment
from aserona_agents.agents.recall_containment_agent import RecallContainmentAgent, RecallContainmentPlan
from aserona_agents.agents.formulary_agent import FormularyAgent, FormularyRecommendation
from aserona_agents.agents.epidemic_foresight_agent import EpidemicForesightAgent, EpidemicForesightBrief
from aserona_agents.agents.supplier_risk_agent import SupplierRiskAgent, SupplierRiskEvaluation
from aserona_agents.orchestration.pareto_engine import (
    ParetoOptimizationEngine,
    OperationalPathway,
    PathwayStrategyType,
    ObjectiveWeights,
)
from aserona_agents.tools.sustainability_tools import calculate_transport_carbon_emissions, optimize_route_milk_run
from aserona_agents.tools.cold_chain_tools import calculate_mean_kinetic_temperature


@pytest.mark.asyncio
async def test_e2e_cold_chain_excursion_to_staged_manifest():
    """End-to-End Scenario: Thermal telemetry excursion triggers Arrhenius kinetic assessment

    and Pareto multi-objective optimization to generate a priority-consumption manifest.
    """
    # 1. Ingest continuous thermal telemetry sensor readings (4 deg C baseline, peaking at 18.5 deg C)
    sensor_readings = [4.1, 4.0, 5.2, 8.5, 12.0, 16.5, 18.5, 15.0, 11.2, 7.0, 4.5, 4.0]
    batch_no = "BAT-VACCINE-2026-X1"
    facility_id = "fac-colombo-cold-01"

    # Verify MKT calculation
    mkt = calculate_mean_kinetic_temperature(sensor_readings)
    assert mkt > 4.0

    # 2. Execute ColdChainAgent
    agent = ColdChainAgent()
    result = await agent.evaluate_batch(
        batch_number=batch_no,
        facility_id=facility_id,
        readings_celsius=sensor_readings,
        medicine_name="Rabies Human Diploid Cell Vaccine",
        sample_interval_minutes=30.0,
        activation_energy_kj_mol=83.14,
    )

    # 3. Assert structured output invariants
    assert result.batch_number == batch_no
    assert result.action in ["PRIORITY_CONSUMPTION", "MANDATORY_QUARANTINE"]
    assert result.acceleration_factor > 1.0
    assert result.equivalent_hours_lost > 0.0
    assert "Quality Control (QC)" in result.non_clinical_disclaimer

    # 4. Route through Pareto Optimization Engine to balance urgency vs vehicle carbon efficiency
    pareto_engine = ParetoOptimizationEngine()
    pathways = [
        OperationalPathway(
            pathway_id="green-cold-priority",
            name="Priority Cold-Chain Express Milk-Run",
            strategy_type=PathwayStrategyType.REDISTRIBUTION,
            delivery_hours=2.5,
            financial_cost_lkr=20000.0,
            shelf_life_days=180.0,
            donor_retained_buffer_pct=85.0,
            cold_chain_transit_risk=0.02,
            cold_chain_urgency=0.95,
            epidemic_surge_coverage_pct=95.0,
            carbon_emissions_kg=14.2,
            units_supplied=500,
        ),
        OperationalPathway(
            pathway_id="slow-bulk-po",
            name="Standard Supplier Bulk Reorder",
            strategy_type=PathwayStrategyType.EMERGENCY_PO,
            delivery_hours=48.0,
            financial_cost_lkr=45000.0,
            shelf_life_days=365.0,
            donor_retained_buffer_pct=100.0,
            cold_chain_transit_risk=0.20,
            cold_chain_urgency=0.10,
            epidemic_surge_coverage_pct=60.0,
            carbon_emissions_kg=85.0,
            units_supplied=500,
        ),
    ]
    weights = ObjectiveWeights(
        weight_speed=0.25,
        weight_cost=0.20,
        weight_shelf_life=0.15,
        weight_donor_equity=0.10,
        weight_cold_chain_urgency=0.15,
        weight_epidemic_surge=0.10,
        weight_carbon_efficiency=0.05,
    )
    evaluated = pareto_engine.evaluate_pathways(pathways, weights=weights)
    assert len(evaluated) == 2
    assert evaluated[0].pathway.pathway_id == "green-cold-priority"
    assert evaluated[0].is_pareto_optimal is True


@pytest.mark.asyncio
async def test_e2e_gs1_batch_recall_ward_containment_pipeline():
    """End-to-End Scenario: Class I recall notice triggers instantaneous ward inventory lock,

    custody hashing, and reverse-logistics dispatch manifest with 21 CFR Part 11 compliance.
    """
    recall_agent = RecallContainmentAgent()
    result = await recall_agent.execute_containment(
        recall_id="REC-WHO-2026-99",
        target_lot_number="LOT-AMX-CONTAM-77",
        target_gtin="00300012345671",
        recall_class="CLASS_I",
        exposed_facilities_data=[
            {
                "facility_id": "fac-colombo-gen",
                "facility_name": "Colombo National Hospital",
                "units_on_hand": 450,
                "storage_location": "Ward 3B Satellite Dispensary",
            },
            {
                "facility_id": "fac-kandy-gen",
                "facility_name": "Kandy General Hospital",
                "units_on_hand": 300,
                "storage_location": "Emergency Trauma Dispensary",
            },
        ],
        central_depot={
            "depot_id": "depot-national-quarantine",
            "depot_name": "National Central Quarantine Depot",
        },
    )

    # Invariant: Every matching unit is locked network-wide
    assert result.total_units_quarantined == 750
    assert result.classification_level == "CLASS_I"
    assert result.containment_status == "FULLY_CONTAINED"
    assert result.affected_facility_count == 2
    assert len(result.reverse_legs) == 2

    # Invariant: Each reverse leg has cryptographic custody seal
    for leg in result.reverse_legs:
        assert leg["chain_of_custody_hash"].startswith("SHA256-")
        assert leg["units_to_return"] > 0

    assert "logistical hold orders" in result.regulatory_disclaimer


@pytest.mark.asyncio
async def test_e2e_epidemic_surge_foresight_to_milk_run():
    """End-to-End Scenario: Outbreak transmission surge triggers SEIR forward buffer pre-fill

    coupled with EcoLogistics milk-run route consolidation and carbon tracking.
    """
    epidemic_agent = EpidemicForesightAgent()
    result = await epidemic_agent.evaluate_surge(
        disease_profile="VECTOR_BORNE_DENGUE",
        baseline_daily_consumption=25.0,
        current_stock=100.0,
        r0=2.6,
        outbreak_day=5,
        regional_depots=[
            {
                "facility_id": "depot-central-store",
                "facility_name": "Central Medical Stores Colombo",
                "available_surplus": 2500,
                "local_daily_burn": 80.0,
                "distance_km": 45.0,
            },
            {
                "facility_id": "depot-ratnapura",
                "facility_name": "Ratnapura Regional Depot",
                "available_surplus": 1800,
                "local_daily_burn": 50.0,
                "distance_km": 95.0,
            },
        ],
    )

    assert result.effective_r0 == 2.6
    assert result.surge_multiplier > 1.5
    assert result.days_to_stockout < 7.0
    assert result.buffer_deficit_units > 0
    assert len(result.prepositioning_proposals) > 0

    # EcoLogistics route consolidation
    legs = [
        {"origin_id": "colombo", "destination_id": "kandy", "distance_km": 115.0, "cargo_weight_kg": 400.0},
        {"origin_id": "colombo", "destination_id": "kurunegala", "distance_km": 94.0, "cargo_weight_kg": 250.0},
    ]
    milk_run = optimize_route_milk_run(individual_transfer_legs=legs)
    assert milk_run.total_co2e_kg >= 0.0
    assert milk_run.savings_percentage >= 0.0


@pytest.mark.asyncio
async def test_e2e_formulary_generic_equivalence_governance():
    """End-to-End Scenario: Essential medicine stockout resolves generic equivalents

    on WHO NEML while strictly blocking unverified clinical substitutions.
    """
    formulary_agent = FormularyAgent()
    result = await formulary_agent.find_equivalents(
        medicine_id="MED-AMX-500",
        needed_quantity=200,
        source_strength_mg=500.0,
        target_strength_mg=250.0,
    )

    assert result.origin_medicine_id == "MED-AMX-500"
    assert result.candidates_count > 0
    assert result.conversion_calculation is not None
    # 200 units of 500mg = 400 units of 250mg
    assert result.conversion_calculation["target_quantity_needed"] == 400
    assert "Chief Pharmacist" in result.non_clinical_disclaimer


@pytest.mark.asyncio
async def test_e2e_supplier_risk_dual_sourcing_resilience():
    """End-to-End Scenario: High-risk single supplier triggers automated dual-sourcing

    quota allocation to guarantee hospital supply continuity.
    """
    risk_agent = SupplierRiskAgent()
    mock_backend = AsyncMock()
    mock_backend.get_supplier_performance = AsyncMock(return_value={
        "supplierId": "SUP-VOLATILE-99",
        "supplierName": "Volatile Pharma",
        "statedLeadTimeDays": 14,
        "totalOrders": 10,
        "completedDeliveries": 8,
        "onTimeDeliveries": 4,
        "onTimeDeliveryRate": 0.40,
        "averageLeadTimeDays": 22.5,
        "leadTimeVarianceDays": 7.5,
        "fulfillmentRate": 0.75,
        "cancelledOrders": 2,
        "riskTier": "CRITICAL",
        "dataQualityCaveats": ["High variance in delivery schedules"],
    })

    result = await risk_agent.evaluate_supplier(
        supplier_id="SUP-VOLATILE-99",
        procurement_backend=mock_backend,
        planned_order_quantity=1000,
        backup_supplier_id="SUP-TIER1-PRIME",
    )

    assert result.supplier_id == "SUP-VOLATILE-99"
    assert result.dual_sourcing_recommendation is not None
    rec = result.dual_sourcing_recommendation
    assert rec.primary_share_pct + rec.secondary_share_pct == 100.0
    assert rec.primary_order_quantity + rec.secondary_order_quantity == 1000
    assert rec.secondary_supplier_id == "SUP-TIER1-PRIME"
