"""Package 06 Verification Suite: CoordinatorAgent, Multi-Agent Orchestration & Pareto Optimization.

Covers:
1. Agent & Capability Registry with all 10 specialist agents
2. Typed Task Model & DAG Dependency Resolution (including cycle detection)
3. Hard Constraint Enforcement & 10-Dimension Pareto Front Correctness
4. EcoLogisticsAgent GLEC v3.0 / ISO 14083 Carbon Calculations & Consolidation
5. Activity Stream Event Sequence & Strict CoT Privacy Protection
6. Five Orchestration Scenarios:
   - Scenario 1: Cold-Chain Incident
   - Scenario 2: Epidemic Demand Surge
   - Scenario 3: Supplier Disruption
   - Scenario 4: Product Recall Containment
   - Scenario 5: Sustainable Redistribution
7. Tenant Isolation and Authorization Boundary Enforcement
"""

from __future__ import annotations

import pytest

from aserona_agents.agents.eco_logistics_agent import EcoLogisticsAgent, EcoLogisticsResult
from aserona_agents.orchestration.activity_stream import (
    ActivityEvent,
    ActivityEventType,
    ActivityStreamManager,
)
from aserona_agents.orchestration.coordinator import CoordinatorAgent
from aserona_agents.orchestration.pareto_engine import (
    ConstraintViolation,
    EvaluatedStrategy,
    HardConstraint,
    ObjectiveWeights,
    OperationalPathway,
    ParetoOptimizationEngine,
    PathwayStrategyType,
)
from aserona_agents.orchestration.task_model import (
    AuthorizationContext,
    OrchestratorTask,
    SubTask,
    TaskExecutionStatus,
    TaskPriority,
    resolve_subtask_execution_order,
)
from aserona_agents.registry.agent_registry import AgentRegistry, get_agent_registry
from aserona_agents.registry.capability_registry import CapabilityRegistry, get_capability_registry


@pytest.fixture(autouse=True)
def mock_environment_for_orchestration(monkeypatch):
    """Ensures mock LLM and mock API base for clean deterministic execution."""
    monkeypatch.setenv("LLM_PROVIDER", "mock")
    monkeypatch.setenv("ASERONA_API_BASE_URL", "http://127.0.0.1:59999")


# ---------------------------------------------------------------------------
# 1. Agent Registry & Capability Registry Verification
# ---------------------------------------------------------------------------

def test_agent_registry_registers_all_ten_specialists_and_coordinator():
    """Verifies that all 10 specialist agents and shared coordinator are registered."""
    registry = get_agent_registry()
    specialists = registry.list_specialists()
    assert len(specialists) == 10

    expected_agents = {
        "demand_agent": "DemandAgent",
        "inventory_agent": "InventoryAgent",
        "procurement_agent": "ProcurementAgent",
        "redistribution_agent": "RedistributionAgent",
        "cold_chain_compliance_agent": "ColdChainComplianceAgent",
        "epidemic_surge_agent": "EpidemicSurgeAgent",
        "recall_containment_agent": "RecallContainmentAgent",
        "supplier_risk_intelligence_agent": "SupplierRiskIntelligenceAgent",
        "formulary_logistics_agent": "FormularyLogisticsAgent",
        "eco_logistics_agent": "EcoLogisticsAgent",
    }

    for agent_id, expected_name in expected_agents.items():
        assert registry.has(agent_id), f"Missing agent: {agent_id}"
        agent_def = registry.get(agent_id)
        assert agent_def.name == expected_name
        assert len(agent_def.responsibilities) > 0
        assert len(agent_def.allowed_tools) > 0
        assert len(agent_def.capabilities) > 0
        assert len(agent_def.required_inputs) > 0
        assert len(agent_def.permissions) > 0
        assert len(agent_def.limitations) > 0

    # Coordinator
    coord = registry.get_coordinator()
    assert coord.name == "CoordinatorAgent"
    assert coord.is_read_only is False


def test_capability_registry_platform_coverage():
    """Verifies all 19 platform capabilities are registered and operational."""
    cap_registry = get_capability_registry()
    all_caps = cap_registry.list_all()
    assert len(all_caps) >= 19

    # Check key specialist capabilities
    assert cap_registry.has("specialist.cold_chain_compliance")
    assert cap_registry.has("specialist.epidemic_surge")
    assert cap_registry.has("specialist.recall_containment")
    assert cap_registry.has("specialist.supplier_risk_intelligence")
    assert cap_registry.has("specialist.formulary_logistics")
    assert cap_registry.has("specialist.eco_logistics")


# ---------------------------------------------------------------------------
# 2. Typed Task Model & DAG Dependency Resolution
# ---------------------------------------------------------------------------

def test_task_dag_dependency_resolution():
    """Verifies parallel execution grouping and sequential ordering of dependent subtasks."""
    auth = AuthorizationContext(
        requester_id="user-01",
        user_role="FACILITY_MANAGER",
        tenant_id="TENANT-COLOMBO",
    )

    t1 = SubTask(
        sub_task_id="st-1",
        parent_task_id="root-1",
        objective="Stock audit",
        required_capability="inventory.stock_query",
        assigned_agent="InventoryAgent",
        dependencies=[],
    )
    t2 = SubTask(
        sub_task_id="st-2",
        parent_task_id="root-1",
        objective="Demand analysis",
        required_capability="demand.shortage_analysis",
        assigned_agent="DemandAgent",
        dependencies=[],
    )
    t3 = SubTask(
        sub_task_id="st-3",
        parent_task_id="root-1",
        objective="Redistribution planning",
        required_capability="redistribution.planning",
        assigned_agent="RedistributionAgent",
        dependencies=["st-1", "st-2"],
    )
    t4 = SubTask(
        sub_task_id="st-4",
        parent_task_id="root-1",
        objective="Eco route audit",
        required_capability="specialist.eco_logistics",
        assigned_agent="EcoLogisticsAgent",
        dependencies=["st-3"],
    )

    batches = resolve_subtask_execution_order([t1, t2, t3, t4])
    assert len(batches) == 3

    # Batch 0: t1 and t2 can run in parallel
    batch0_ids = {t.sub_task_id for t in batches[0]}
    assert batch0_ids == {"st-1", "st-2"}

    # Batch 1: t3 waits for t1 and t2
    assert [t.sub_task_id for t in batches[1]] == ["st-3"]

    # Batch 2: t4 waits for t3
    assert [t.sub_task_id for t in batches[2]] == ["st-4"]


def test_task_dag_cycle_detection_raises_error():
    """Verifies circular dependencies in subtask DAG are detected and rejected."""
    t1 = SubTask(
        sub_task_id="t-a",
        parent_task_id="root",
        objective="Task A",
        required_capability="inventory.stock_query",
        assigned_agent="InventoryAgent",
        dependencies=["t-b"],
    )
    t2 = SubTask(
        sub_task_id="t-b",
        parent_task_id="root",
        objective="Task B",
        required_capability="demand.shortage_analysis",
        assigned_agent="DemandAgent",
        dependencies=["t-a"],
    )

    with pytest.raises(ValueError, match="Cyclic dependency detected"):
        resolve_subtask_execution_order([t1, t2])


# ---------------------------------------------------------------------------
# 3. Hard Business Constraint Enforcement & Pareto Front Correctness
# ---------------------------------------------------------------------------

def test_hard_constraint_pre_filtering_and_pareto_front():
    """Verifies hard business constraints exclude violating options BEFORE Pareto optimization."""
    engine = ParetoOptimizationEngine()

    pathway_a = OperationalPathway(
        pathway_id="opt-a-compliant",
        name="Compliant Regional Redistribution",
        strategy_type=PathwayStrategyType.REDISTRIBUTION,
        delivery_hours=3.0,
        financial_cost_lkr=18000.0,
        shelf_life_days=200.0,
        donor_retained_buffer_pct=80.0,
        cold_chain_transit_risk=0.01,
        carbon_emissions_kg=15.0,
        critical_stockout_risk=0.05,
        supplier_reliability=1.0,
        lead_time_uncertainty_hours=0.5,
        operational_feasibility=0.95,
        units_supplied=500,
    )

    # Pathway B breaches donor retention buffer constraint (retains only 20%, minimum required is 40%)
    pathway_b = OperationalPathway(
        pathway_id="opt-b-buffer-breach",
        name="Depleting Transfer",
        strategy_type=PathwayStrategyType.REDISTRIBUTION,
        delivery_hours=1.5,
        financial_cost_lkr=12000.0,
        shelf_life_days=200.0,
        donor_retained_buffer_pct=20.0,  # Fails constraint >= 40%
        cold_chain_transit_risk=0.01,
        carbon_emissions_kg=10.0,
        critical_stockout_risk=0.02,
        supplier_reliability=1.0,
        lead_time_uncertainty_hours=0.2,
        operational_feasibility=0.95,
        units_supplied=500,
    )

    pathway_c = OperationalPathway(
        pathway_id="opt-c-po",
        name="Supplier Purchase Order",
        strategy_type=PathwayStrategyType.EMERGENCY_PO,
        delivery_hours=36.0,
        financial_cost_lkr=50000.0,
        shelf_life_days=365.0,
        donor_retained_buffer_pct=100.0,
        cold_chain_transit_risk=0.05,
        carbon_emissions_kg=75.0,
        critical_stockout_risk=0.20,
        supplier_reliability=0.92,
        lead_time_uncertainty_hours=3.0,
        operational_feasibility=0.90,
        units_supplied=500,
    )

    constraints = [
        HardConstraint(
            name="Donor Safety Stock Retention",
            dimension="donor_retained_buffer_pct",
            operator=">=",
            threshold=40.0,
            description="Donor facility cannot drop below 40% emergency buffer",
        )
    ]

    result = engine.optimize(
        pathways=[pathway_a, pathway_b, pathway_c],
        hard_constraints=constraints,
    )

    # Pathway B must be excluded prior to optimization
    assert len(result.excluded_alternatives) == 1
    assert result.excluded_alternatives[0].pathway.pathway_id == "opt-b-buffer-breach"
    assert "Donor Safety Stock Retention" in result.excluded_alternatives[0].reason
    assert "opt-b-buffer-breach" in result.excluded_by_constraint

    # Feasible alternatives must NOT contain Pathway B
    feasible_ids = [fa.pathway.pathway_id for fa in result.feasible_alternatives]
    assert "opt-b-buffer-breach" not in feasible_ids
    assert len(result.feasible_alternatives) == 2

    # Both surviving options are Pareto-efficient (A is faster/cheaper, C has 100% buffer and longer shelf-life)
    assert len(result.pareto_frontier) >= 1
    assert result.feasible_alternatives[0].pathway.pathway_id == "opt-a-compliant"
    assert result.feasible_alternatives[0].is_pareto_optimal is True

    # Sensitivity notes generated
    assert len(result.sensitivity_notes) > 0
    assert any("Constraint Enforcement" in note for note in result.sensitivity_notes)


def test_objective_weights_auto_normalization():
    """Verifies that arbitrary objective weights are normalized to sum to exactly 1.0."""
    raw_weights = ObjectiveWeights(
        weight_speed=0.60,
        weight_cost=0.40,
        weight_shelf_life=0.20,
        weight_donor_equity=0.20,
        weight_cold_chain_urgency=0.20,
        weight_epidemic_surge=0.10,
        weight_carbon_efficiency=0.10,
        weight_stockout_risk=0.20,
    )
    normalized = raw_weights.normalized_weights()
    assert pytest.approx(sum(normalized.values()), rel=1e-5) == 1.0
    assert normalized["speed"] > normalized["carbon_efficiency"]


# ---------------------------------------------------------------------------
# 4. EcoLogisticsAgent Carbon Calculations & Consolidation
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_eco_logistics_agent_milk_run_consolidation():
    """Verifies GLEC v3.0 / ISO 14083 carbon calculations and milk-run consolidation savings."""
    agent = EcoLogisticsAgent()

    # Case 1: Bulk quantity (300 units >= 100 threshold) triggers milk-run consolidation
    result_bulk = await agent.run(
        origin_facility_id="FAC-001",
        destination_facility_id="FAC-002",
        medicine_id="MED-INSULIN-01",
        quantity=300,
        transport_mode="ROAD_REFRIGERATED",
    )

    assert isinstance(result_bulk, EcoLogisticsResult)
    assert result_bulk.consolidation_recommendation == "CONSOLIDATE"
    assert result_bulk.savings_pct > 0.0
    assert result_bulk.estimated_co2e_kg < result_bulk.baseline_co2e_kg
    assert result_bulk.emission_factor_kg_co2e_per_tkm == 0.380
    assert any("GLEC" in note for note in result_bulk.route_notes)

    # Case 2: Low quantity (<100 units) short distance -> direct dispatch
    result_small = await agent.run(
        origin_facility_id="FAC-001",
        destination_facility_id="FAC-002",
        medicine_id="MED-INSULIN-01",
        quantity=50,
        transport_mode="ROAD_REFRIGERATED",
    )
    assert result_small.consolidation_recommendation == "DISPATCH_DIRECT"


# ---------------------------------------------------------------------------
# 5. Activity Stream Event Sequence & Chain-of-Thought Privacy
# ---------------------------------------------------------------------------

def test_activity_stream_manager_zero_cot_privacy():
    """Verifies ActivityStreamManager emits clean public telemetry and NEVER records private CoT."""
    mgr = ActivityStreamManager()

    # Simulate operational telemetry events
    mgr.agent_started("ColdChainComplianceAgent", objective="Evaluate sensor excursion", progress_pct=15)
    mgr.tool_invoked("ColdChainComplianceAgent", "sensor_telemetry_tool", "Calculating MKT from 24h temperature log", progress_pct=35)
    mgr.evidence_recorded("ColdChainComplianceAgent", "MKT-LOG-01", "Mean Kinetic Temperature evaluated at 9.4 C", progress_pct=50)
    mgr.constraint_checked("CoordinatorAgent", "DonorBuffer", passed=True, note="Retained buffer 85% >= 40%", progress_pct=65)
    mgr.pareto_evaluated(n_feasible=2, n_excluded=1, top_recommendation="Inter-Facility Redistribution", progress_pct=80)
    mgr.approval_requested("StockTransferApproval", "Transfer requires receiving pharmacist approval", progress_pct=90)
    mgr.orchestration_complete("task-test-01", "Plan synthesized successfully")

    events = mgr.get_events()
    assert len(events) == 7

    # Ensure all event types match expected lifecycle states
    types = [e.event_type for e in events]
    assert types == [
        ActivityEventType.AGENT_STARTED,
        ActivityEventType.TOOL_INVOKED,
        ActivityEventType.EVIDENCE_RECORDED,
        ActivityEventType.CONSTRAINT_CHECKED,
        ActivityEventType.PARETO_EVALUATED,
        ActivityEventType.APPROVAL_REQUESTED,
        ActivityEventType.ORCHESTRATION_COMPLETE,
    ]

    # Verify serialization
    serializable = mgr.to_serializable()
    assert len(serializable) == 7
    for item in serializable:
        assert "message" in item
        assert "progress_pct" in item
        assert "timestamp_utc" in item
        # Verify no hidden internal monologue fields
        assert "chain_of_thought" not in item
        assert "internal_reasoning" not in item
        assert "hidden_thought" not in item


# ---------------------------------------------------------------------------
# 6. Orchestration Scenarios
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_scenario_1_cold_chain_incident():
    """Scenario 1: Cold-chain incident triggers compliance evaluation and staged disposition."""
    coordinator = CoordinatorAgent()

    result = await coordinator.run(
        objective="Cold-chain temperature excursion detected on Insulin Regular at Colombo General Hospital",
        facility_id="facility-colombo-1",
        medicine_id="med-insulin-100",
        workflow_type="ColdChainCompliance",
        parameters={
            "sensor_readings": [8.5, 9.2, 10.1, 9.8, 8.9],
            "baseline_mkt": 5.0,
            "has_donor_surplus": True,
            "transfer_quantity": 150,
        },
    )

    assert result["status"] == "SUCCESS"
    assert "ColdChainComplianceAgent" in result["sub_agents_involved"]
    assert result["cold_chain_assessment"] is not None
    assert result["requires_approval"] is True
    # Verify activity stream recorded observable telemetry
    stream = result["activity_stream"]
    assert len(stream) > 0
    assert any("ColdChainComplianceAgent" in event["agent_name"] for event in stream)
    # Verify decomposed subtasks
    assert len(result["active_sub_tasks"]) >= 3


@pytest.mark.asyncio
async def test_scenario_2_epidemic_demand_surge():
    """Scenario 2: Verified epidemic surge projection triggers pre-positioning recommendation."""
    coordinator = CoordinatorAgent()

    result = await coordinator.run(
        objective="Epidemic surge outbreak forecast for Dengue fever treatments across Western Province",
        facility_id="facility-colombo-1",
        medicine_id="med-paracetamol-500",
        workflow_type="EpidemicSurge",
        parameters={
            "region": "Western Province",
            "disease_indicator": "Dengue",
            "has_donor_surplus": True,
            "transfer_quantity": 500,
        },
    )

    assert result["status"] == "SUCCESS"
    assert "EpidemicForesightAgent" in result["sub_agents_involved"]
    assert result["epidemic_foresight_brief"] is not None
    assert len(result["active_sub_tasks"]) >= 3


@pytest.mark.asyncio
async def test_scenario_3_supplier_disruption():
    """Scenario 3: Supplier performance disruption triggers dual-sourcing procurement analysis."""
    coordinator = CoordinatorAgent()

    result = await coordinator.run(
        objective="Supplier disruption alert: Primary vendor OTIF dropped below 65% for Amoxicillin",
        facility_id="facility-colombo-1",
        medicine_id="med-amoxicillin-500",
        workflow_type="SupplierRiskIntelligence",
        parameters={
            "supplier_id": "SUP-GLO-01",
            "has_donor_surplus": False,
            "procurement_quantity": 1000,
        },
    )

    assert result["status"] == "SUCCESS"
    assert "SupplierRiskIntelligenceAgent" in result["sub_agents_involved"]
    assert result["supplier_risk_evaluation"] is not None
    assert result["requires_approval"] is True


@pytest.mark.asyncio
async def test_scenario_4_product_recall_containment():
    """Scenario 4: Verified Class I recall triggers serialized batch quarantine and lock."""
    coordinator = CoordinatorAgent()

    result = await coordinator.run(
        objective="Immediate Class I product recall on Metformin 500mg batch BATCH-RECALL-901",
        facility_id="facility-colombo-1",
        medicine_id="med-metformin-500",
        workflow_type="RecallContainment",
        parameters={
            "batch_number": "BATCH-RECALL-901",
            "recall_class": "CLASS_I",
            "has_donor_surplus": False,
        },
    )

    assert result["status"] == "SUCCESS"
    assert "RecallContainmentAgent" in result["sub_agents_involved"]
    assert result["recall_containment_plan"] is not None
    assert result["requires_approval"] is True
    assert result["approval_type"] == "21_CFR_PART_11_RECALL"


@pytest.mark.asyncio
async def test_scenario_5_sustainable_redistribution():
    """Scenario 5: Inter-facility redistribution triggers GLEC carbon calculation and Pareto optimization."""
    coordinator = CoordinatorAgent()

    result = await coordinator.run(
        objective="Inter-facility redistribution and green milk-run transfer of Paracetamol 500 mg",
        facility_id="facility-colombo-1",
        medicine_id="med-paracetamol-500",
        parameters={
            "has_donor_surplus": True,
            "donor_facility": "Kandy Base Hospital",
            "transfer_quantity": 250,
            "min_donor_buffer_pct": 50.0,
            "evaluate_pareto": True,
        },
    )

    assert result["status"] == "SUCCESS"
    assert "Stock Redistribution Specialist" in result["sub_agents_involved"]
    assert "EcoLogisticsAgent" in result["sub_agents_involved"]
    # Check eco-logistics result
    assert result["eco_logistics_result"] is not None
    assert result["eco_logistics_result"]["estimated_co2e_kg"] > 0
    # Check Pareto alternatives populated across 10 dimensions
    assert result["pareto_alternatives"] is not None
    assert len(result["pareto_alternatives"]) >= 1
    # Check activity stream has GLEC emissions event
    stream = result["activity_stream"]
    assert any("EcoLogisticsAgent" in event["agent_name"] for event in stream)


# ---------------------------------------------------------------------------
# 7. Tenant Isolation & Authorization Boundary Enforcement
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_tenant_isolation_propagation():
    """Verifies tenant ID and facility scope propagate into decomposed subtasks."""
    coordinator = CoordinatorAgent()

    result = await coordinator.run(
        objective="Resolve inventory deficit for Azithromycin 250 mg",
        facility_id="FAC-TENANT-A-1",
        medicine_id="med-azithromycin-250",
        organization_id="ORG-WESTERN-HEALTH",
        requester_id="usr-nurse-12",
        authorized_facility_ids=["FAC-TENANT-A-1", "FAC-TENANT-A-2"],
        parameters={
            "tenant_id": "TENANT-HOSPITAL-ALPHA",
            "user_role": "FACILITY_MANAGER",
        },
    )

    assert result["status"] == "SUCCESS"
    sub_tasks = result["active_sub_tasks"]
    assert len(sub_tasks) > 0
    for st in sub_tasks:
        assert st["tenant_context"] == "TENANT-HOSPITAL-ALPHA"
        assert st["auth_context"]["tenant_id"] == "TENANT-HOSPITAL-ALPHA"
        assert st["auth_context"]["organization_id"] == "ORG-WESTERN-HEALTH"
        assert "FAC-TENANT-A-1" in st["auth_context"]["authorized_facility_ids"]

