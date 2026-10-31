"""Unit tests for Stage 2 Cognitive Reasoning, Pareto Engine, and Self-Correction (Phase 10)."""

import pytest
from aserona_agents.orchestration.pareto_engine import (
    OperationalPathway,
    ObjectiveWeights,
    ParetoOptimizationEngine,
    PathwayStrategyType,
)
from aserona_agents.orchestration.self_correct import (
    PlanVerificationEngine,
    ViolationSeverity,
)
from aserona_agents.orchestration.circuit_breaker import (
    AlgorithmicCircuitBreaker,
)
from aserona_agents.orchestration.memory_engine import (
    CognitiveMemoryEngine,
)


def test_pareto_engine_evaluates_and_identifies_frontier():
    engine = ParetoOptimizationEngine()

    pathways = [
        # Option A: Fast redistribution, medium cost, high safety buffer preserved
        OperationalPathway(
            pathway_id="path-a",
            name="Kandy Emergency Redistribution",
            strategy_type=PathwayStrategyType.REDISTRIBUTION,
            delivery_hours=4.0,
            financial_cost_lkr=15000.0,
            shelf_life_days=180.0,
            donor_retained_buffer_pct=85.0,
            units_supplied=300,
        ),
        # Option B: Emergency Supplier PO - slow (48h), expensive, but 100% buffer preserved
        OperationalPathway(
            pathway_id="path-b",
            name="SPMC Emergency Purchase Order",
            strategy_type=PathwayStrategyType.EMERGENCY_PO,
            delivery_hours=48.0,
            financial_cost_lkr=65000.0,
            shelf_life_days=365.0,
            donor_retained_buffer_pct=100.0,
            units_supplied=500,
        ),
        # Option C: Dominated option - very slow (50h), very expensive, low buffer (20%)
        OperationalPathway(
            pathway_id="path-c",
            name="Sub-optimal Distant Transfer",
            strategy_type=PathwayStrategyType.REDISTRIBUTION,
            delivery_hours=50.0,
            financial_cost_lkr=90000.0,
            shelf_life_days=90.0,
            donor_retained_buffer_pct=20.0,
            units_supplied=200,
        ),
    ]

    evaluated = engine.evaluate_pathways(pathways)

    assert len(evaluated) == 3
    # Rank 1 should be the most efficient (Option A)
    assert evaluated[0].pathway.pathway_id == "path-a"
    assert evaluated[0].is_pareto_optimal is True
    assert evaluated[0].composite_score > evaluated[1].composite_score

    # Option C should definitely be dominated
    opt_c = next(e for e in evaluated if e.pathway.pathway_id == "path-c")
    assert opt_c.is_pareto_optimal is False
    assert opt_c.rank == 3


def test_self_correct_blocks_conservation_violation_and_auto_repairs():
    verifier = PlanVerificationEngine()

    plan = {
        "strategy_type": "REDISTRIBUTION",
        "transfer_quantity": 400,
        "transit_hours": 3.0,
    }
    # Donor only has 300 available and needs 100 safety stock -> Max allowable transfer is 200
    facility_context = {
        "facility_id": "fac-kandy",
        "available_stock": 300,
        "minimum_safety_stock": 100,
        "batch_shelf_life_days": 120.0,
    }

    result = verifier.verify_and_correct_plan(plan, facility_context=facility_context)

    # Should detect violation and auto-repair
    assert result.auto_repaired is True
    assert any(v.rule_name == "ConservationOfSafetyStock" for v in result.violations)
    assert result.repaired_plan["transfer_quantity"] == 200


def test_self_correct_blocks_quarantined_batches():
    verifier = PlanVerificationEngine()

    plan = {
        "strategy_type": "REDISTRIBUTION",
        "transfer_quantity": 100,
        "batch_number": "BATCH-QUAR-999",
        "batch_status": "QUARANTINED",
    }

    result = verifier.verify_and_correct_plan(plan)
    assert result.is_valid is False
    assert any(v.rule_name == "Phase09TraceabilityQuarantineGate" for v in result.violations)


def test_circuit_breaker_computes_deterministic_shortage_plan():
    breaker = AlgorithmicCircuitBreaker()
    status = breaker.compute_deterministic_shortage_fallback(
        medicine_name="Amoxicillin 500mg",
        facility_name="Colombo Base Hospital",
        usable_stock=40,
        daily_consumption=20.0,
        safety_threshold=100,
    )

    assert status.is_tripped is True
    manifest = status.safe_manifest
    assert manifest["projected_deficit_units"] == 60
    assert manifest["days_of_supply_remaining"] == 2.0
    assert manifest["requires_human_approval"] is True


def test_memory_engine_records_facts_and_manages_scratchpad():
    mem = CognitiveMemoryEngine()
    session_id = "test-session-10"

    scratchpad = mem.get_or_create_scratchpad(session_id)
    scratchpad.set_transient("active_medicine", "Paracetamol")
    assert scratchpad.get_transient("active_medicine") == "Paracetamol"

    fact = mem.record_fact(
        session_id=session_id,
        entity_type="FACILITY",
        entity_id="fac-galle",
        property_key="available_paracetamol",
        property_value=1200,
        source_api="InventoryService.GetStock",
    )

    facts = mem.get_facts_for_entity(session_id, "fac-galle")
    assert len(facts) == 1
    assert facts[0].property_value == 1200

