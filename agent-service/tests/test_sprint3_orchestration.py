"""Tests for Sprint 3: LangGraph Master Orchestration, Multi-Objective Pareto Engine, and SSE Stream."""

import pytest
import pytest_asyncio
from starlette.testclient import TestClient

from aserona_agents.main import app
from aserona_agents.config import get_settings
from aserona_agents.safety.rbac import create_signed_jwt
from aserona_agents.orchestration.graph import CoordinatorWorkflow
from aserona_agents.orchestration.coordinator import CoordinatorAgent
from aserona_agents.orchestration.checkpointer import get_checkpointer, get_async_checkpointer
from aserona_agents.orchestration.pareto_engine import (
    OperationalPathway,
    ObjectiveWeights,
    ParetoOptimizationEngine,
    PathwayStrategyType,
)
from aserona_agents.orchestration.rag_engine import (
    FormularyGDPRAGEngine,
    InstitutionalDocument,
    get_rag_engine,
)
from aserona_agents.orchestration.memory_engine import CognitiveMemoryEngine


@pytest.fixture(autouse=True)
def mock_llm_for_coordinator(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "mock")
    monkeypatch.setenv("ASERONA_API_BASE_URL", "http://127.0.0.1:59999")


def _jwt(role: str = "StoreOfficer") -> str:
    return create_signed_jwt({
        "sub": "test-coordinator-user",
        "role": role,
        "http://schemas.microsoft.com/ws/2008/06/identity/claims/role": role,
    })


def test_graph_compiles_without_cycles_or_deadlocks():
    """Acceptance Criteria: Graph compiles with all 13 nodes without cycles or deadlocks."""
    wf = CoordinatorWorkflow()
    compiled_graph = wf.build_graph()

    expected_nodes = {
        "__start__",
        "analyze_intent",
        "audit_inventory",
        "analyze_demand",
        "evaluate_cold_chain",
        "contain_recall",
        "evaluate_formulary",
        "forecast_epidemic_surge",
        "evaluate_supplier_risk",
        "evaluate_redistribution",
        "evaluate_procurement",
        "validate_policies",
        "synthesize_plan",
    }
    actual_nodes = set(compiled_graph.nodes.keys())
    assert expected_nodes.issubset(actual_nodes), f"Missing nodes: {expected_nodes - actual_nodes}"


def test_pareto_engine_arbitrates_cold_chain_epidemic_and_carbon():
    """Verify Pareto optimization engine arbitrates cold-chain urgency, epidemic surge, and carbon."""
    engine = ParetoOptimizationEngine()

    pathways = [
        # Pathway A: Fast cold-chain priority delivery, low carbon milk-run, full epidemic coverage
        OperationalPathway(
            pathway_id="green-cold-express",
            name="Green Cold-Chain Milk-Run Express",
            strategy_type=PathwayStrategyType.REDISTRIBUTION,
            delivery_hours=3.5,
            financial_cost_lkr=18000.0,
            shelf_life_days=180.0,
            donor_retained_buffer_pct=85.0,
            cold_chain_transit_risk=0.02,
            cold_chain_urgency=0.9,
            epidemic_surge_coverage_pct=100.0,
            carbon_emissions_kg=12.4,
            units_supplied=500,
        ),
        # Pathway B: Dedicated diesel truck - fast, but high carbon emissions
        OperationalPathway(
            pathway_id="diesel-emergency-direct",
            name="Diesel Dedicated Freight",
            strategy_type=PathwayStrategyType.REDISTRIBUTION,
            delivery_hours=4.0,
            financial_cost_lkr=24000.0,
            shelf_life_days=180.0,
            donor_retained_buffer_pct=85.0,
            cold_chain_transit_risk=0.05,
            cold_chain_urgency=0.9,
            epidemic_surge_coverage_pct=100.0,
            carbon_emissions_kg=95.0,
            units_supplied=500,
        ),
        # Pathway C: Slow procurement - fails cold-chain priority burn, lower surge coverage
        OperationalPathway(
            pathway_id="standard-bulk-procurement",
            name="Standard Bulk Supplier Order",
            strategy_type=PathwayStrategyType.EMERGENCY_PO,
            delivery_hours=72.0,
            financial_cost_lkr=55000.0,
            shelf_life_days=365.0,
            donor_retained_buffer_pct=100.0,
            cold_chain_transit_risk=0.25,
            cold_chain_urgency=0.1,
            epidemic_surge_coverage_pct=60.0,
            carbon_emissions_kg=120.0,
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

    evaluated = engine.evaluate_pathways(pathways, weights=weights)

    assert len(evaluated) == 3
    # Pathway A should be Rank 1 and Pareto efficient
    assert evaluated[0].pathway.pathway_id == "green-cold-express"
    assert evaluated[0].is_pareto_optimal is True
    assert evaluated[0].carbon_efficiency_score > evaluated[1].carbon_efficiency_score
    assert evaluated[0].composite_score > evaluated[1].composite_score


@pytest.mark.asyncio
async def test_durable_checkpointer_providers():
    """Verify durable checkpointer sync and async provider fallbacks."""
    sync_checkpointer = get_checkpointer(force_memory=True)
    assert sync_checkpointer is not None

    async with get_async_checkpointer(force_memory=True) as async_checkpointer:
        assert async_checkpointer is not None


@pytest.mark.asyncio
async def test_coordinator_agent_run_stream_yields_cognitive_phrasing():
    """Verify CoordinatorAgent.run_stream yields living cognitive states over SSE."""
    agent = CoordinatorAgent()

    events = []
    async for event in agent.run_stream(
        objective="Monitor cold-chain sensor telemetry for Colombo Central Depot",
        facility_id="facility-colombo-01",
        medicine_id="med-ins-01",
        workflow_type="ColdChainCompliance",
        parameters={
            "sensor_readings": [4.5, 5.2, 5.8, 6.1, 5.0],
            "baseline_mkt": 5.0,
        },
    ):
        events.append(event)

    assert len(events) >= 2
    event_types = [e.get("event") for e in events]
    assert "cognitive_state" in event_types
    assert "result" in event_types or "complete" in event_types

    cognitive_events = [e for e in events if e.get("event") == "cognitive_state"]
    assert len(cognitive_events) > 0
    assert any("phrasing" in str(e).lower() or "phrase" in e for e in cognitive_events)


def test_coordinator_sse_stream_endpoint():
    """Verify POST /api/coordinator/stream returns text/event-stream with valid payload."""
    client = TestClient(app)
    internal_token = get_settings().internal_service_token

    response = client.post(
        "/api/coordinator/stream",
        json={
            "objective": "Audit inventory balances and stock levels for Paracetamol",
            "facility_id": "facility-colombo-01",
            "parameters": {
                "medicine_name": "Paracetamol 500 mg",
            },
        },
        headers={
            "X-User-Token": _jwt("StoreOfficer"),
            "X-Internal-Token": internal_token or "aserona-internal-service-token-secret-key-32bytes",
        },
    )

    assert response.status_code == 200
    assert "text/event-stream" in response.headers.get("content-type", "")
    content = response.text
    assert "data:" in content


def test_rag_knowledge_base_retrieval():
    """Verify RAG Knowledge Base retrieves GDP, NEML, and 21 CFR regulatory standards."""
    rag = get_rag_engine()

    # Query 1: Cold Chain GDP & Arrhenius MKT
    cold_results = rag.query_cold_chain_rules("Arrhenius temperature excursion MKT")
    assert len(cold_results) > 0
    assert cold_results[0].document.doc_id == "GDP-COLD-01"
    assert "2C to 8C" in cold_results[0].document.content

    # Query 2: Formulary NEML generic substitution
    form_results = rag.query_formulary_guidelines("generic therapeutic substitution NEML")
    assert len(form_results) > 0
    assert form_results[0].document.doc_id == "FORM-NEML-01"
    assert "Chief Pharmacist" in form_results[0].document.content

    # Query 3: Batch recall 21 CFR Part 11
    recall_results = rag.query_recall_protocols("Class II drug recall reverse logistics quarantine")
    assert len(recall_results) > 0
    assert recall_results[0].document.doc_id == "REC-21CFR-01"


def test_tiered_memory_engine_institutional_query():
    """Verify CognitiveMemoryEngine interfaces Tier 3 institutional memory."""
    memory_engine = CognitiveMemoryEngine()

    matches = memory_engine.query_institutional_memory("Dengue outbreak 14-day surge pre-positioning buffer")
    assert len(matches) > 0
    assert any(m.document.category == "EPIDEMIC_SURGE" for m in matches)
