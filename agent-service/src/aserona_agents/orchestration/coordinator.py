from __future__ import annotations

import logging
from typing import Any, Dict, List, Optional
from uuid import uuid4

from aserona_agents.agents.eco_logistics_agent import EcoLogisticsAgent, EcoLogisticsResult
from aserona_agents.llm.provider import LLMProvider
from aserona_agents.orchestration.activity_stream import ActivityStreamManager
from aserona_agents.orchestration.graph import CoordinatorWorkflow
from aserona_agents.orchestration.pareto_engine import (
    HardConstraint,
    ObjectiveWeights,
    OperationalPathway,
    ParetoOptimizationEngine,
    PathwayStrategyType,
)
from aserona_agents.orchestration.state import CoordinatorState
from aserona_agents.orchestration.task_model import (
    AuthorizationContext,
    OrchestratorTask,
    SubTask,
    TaskExecutionStatus,
    TaskPriority,
    resolve_subtask_execution_order,
)
from aserona_agents.orchestration.ui_engine import UIEngine
from aserona_agents.registry.agent_registry import get_agent_registry
from aserona_agents.registry.capability_registry import get_capability_registry

logger = logging.getLogger(__name__)


class CoordinatorAgent:
    """The central Aserona Enterprise Multi-Agent Coordinator.
    
    Dynamically routes high-level operational objectives between 10 specialist agents:
    - 1. DemandAgent: Consumption velocity, days-of-supply, and shortage forecast
    - 2. InventoryAgent: On-hand balances, batch lots, and FEFO expiry tracking
    - 3. ProcurementAgent: Purchase order drafting and emergency policy validation
    - 4. RedistributionAgent: Inter-facility surplus matching and transfer planning
    - 5. ColdChainComplianceAgent: Thermal sensor kinetics, MKT, and Arrhenius stability
    - 6. EpidemicSurgeAgent: SEIR epidemic wave modeling and 14-day surge pre-positioning
    - 7. RecallContainmentAgent: GS1 GTIN lot isolation and reverse-logistics containment
    - 8. SupplierRiskIntelligenceAgent: Supplier OTIF metrics and dual-sourcing splits
    - 9. FormularyLogisticsAgent: WHO NEML bioequivalence and ATC generic substitution
    - 10. EcoLogisticsAgent: GLEC v3.0 carbon accounting and green milk-run routing
    
    Maintains durable task state, evidence provenance, multi-dimensional confidence,
    layered security screening, Pareto trade-off optimization, and observable telemetry.
    """

    def __init__(self, llm_provider: LLMProvider | None = None, checkpointer: Any = None):
        self.workflow = CoordinatorWorkflow(llm_provider=llm_provider)
        self.checkpointer = checkpointer
        self.app = self.workflow.build_graph(checkpointer=checkpointer)

    @property
    def inventory_backend(self):
        return self.workflow.inventory_backend

    @inventory_backend.setter
    def inventory_backend(self, value):
        self.workflow.inventory_backend = value

    @property
    def prompt_loader(self):
        """Returns the version-controlled prompt loader for the coordinator."""
        return self.workflow.prompt_loader

    @property
    def active_prompt_version(self) -> str:
        """Returns the currently active prompt version."""
        return self.workflow.prompt_loader.active_version

    def resolve_prompt(self, prompt_id: str, version: str | None = None):
        """Resolves a versioned coordinator prompt with hash integrity checking."""
        return self.workflow.prompt_loader.resolve_prompt(prompt_id, version)

    def decompose_operational_task(
        self,
        objective: str,
        auth_context: Optional[AuthorizationContext] = None,
        facility_id: Optional[str] = None,
        medicine_id: Optional[str] = None,
        parameters: Optional[Dict[str, Any]] = None,
        task_id: Optional[str] = None,
    ) -> OrchestratorTask:
        """Decomposes an operational request into typed SubTask DAG nodes with dependencies."""
        assigned_task_id = task_id or f"task-{uuid4().hex[:8]}"
        corr_id = f"corr-{uuid4().hex[:8]}"
        params = parameters or {}

        ctx = auth_context or AuthorizationContext(
            requester_id="system-coordinator",
            user_role="FACILITY_MANAGER",
            tenant_id="GLOBAL",
            authorized_facility_ids=[facility_id] if facility_id else [],
        )

        lower_obj = objective.lower()
        sub_tasks: List[SubTask] = []

        # Scenario 1: Cold-Chain Incident
        if any(w in lower_obj for w in ["temperature", "excursion", "cold-chain", "mkt", "thermal", "sensor"]):
            st1 = SubTask(
                sub_task_id=f"{assigned_task_id}-st1",
                parent_task_id=assigned_task_id,
                tenant_context=ctx.tenant_id,
                auth_context=ctx,
                objective=f"Audit affected batch inventories and cold-storage units for {medicine_id or 'refrigerated medicine'}",
                required_capability="inventory.stock_query",
                input_refs={"facility_id": facility_id, "medicine_id": medicine_id},
                assigned_agent="InventoryAgent",
                is_read_only=True,
                dependencies=[],
            )
            st2 = SubTask(
                sub_task_id=f"{assigned_task_id}-st2",
                parent_task_id=assigned_task_id,
                tenant_context=ctx.tenant_id,
                auth_context=ctx,
                objective="Evaluate thermal excursion telemetry, MKT, and Arrhenius degradation kinetics",
                required_capability="specialist.cold_chain_compliance",
                input_refs={"medicine_id": medicine_id, "readings": params.get("sensor_readings", [])},
                assigned_agent="ColdChainComplianceAgent",
                is_read_only=True,
                dependencies=[st1.sub_task_id],
            )
            st3 = SubTask(
                sub_task_id=f"{assigned_task_id}-st3",
                parent_task_id=assigned_task_id,
                tenant_context=ctx.tenant_id,
                auth_context=ctx,
                objective="Formulate priority-burn transfer or quarantine disposition recommendation",
                required_capability="redistribution.planning",
                input_refs={"facility_id": facility_id, "medicine_id": medicine_id},
                assigned_agent="RedistributionAgent",
                is_read_only=False,
                dependencies=[st2.sub_task_id],
            )
            sub_tasks = [st1, st2, st3]

        # Scenario 2: Epidemic Demand Surge
        elif any(w in lower_obj for w in ["epidemic", "surge", "transmission", "r0", "outbreak", "seir"]):
            st1 = SubTask(
                sub_task_id=f"{assigned_task_id}-st1",
                parent_task_id=assigned_task_id,
                tenant_context=ctx.tenant_id,
                auth_context=ctx,
                objective="Calculate current consumption burn rate and days of supply",
                required_capability="demand.shortage_analysis",
                input_refs={"facility_id": facility_id, "medicine_id": medicine_id},
                assigned_agent="DemandAgent",
                is_read_only=True,
                dependencies=[],
            )
            st2 = SubTask(
                sub_task_id=f"{assigned_task_id}-st2",
                parent_task_id=assigned_task_id,
                tenant_context=ctx.tenant_id,
                auth_context=ctx,
                objective="Project 14-day epidemic wave transmission multipliers and buffer depletion",
                required_capability="specialist.epidemic_surge",
                input_refs={"region": params.get("region", "Western"), "disease_indicator": params.get("disease_indicator", "Dengue")},
                assigned_agent="EpidemicSurgeAgent",
                is_read_only=True,
                dependencies=[st1.sub_task_id],
            )
            st3 = SubTask(
                sub_task_id=f"{assigned_task_id}-st3",
                parent_task_id=assigned_task_id,
                tenant_context=ctx.tenant_id,
                auth_context=ctx,
                objective="Assess candidate donor facility retention buffers and surge redistribution capacity",
                required_capability="redistribution.planning",
                input_refs={"destination_facility_id": facility_id, "medicine_id": medicine_id},
                assigned_agent="RedistributionAgent",
                is_read_only=False,
                dependencies=[st2.sub_task_id],
            )
            sub_tasks = [st1, st2, st3]

        # Scenario 3: Product Recall Containment
        elif any(w in lower_obj for w in ["recall", "quarantine", "containment", "gtin", "part 11", "batch-quar"]):
            st1 = SubTask(
                sub_task_id=f"{assigned_task_id}-st1",
                parent_task_id=assigned_task_id,
                tenant_context=ctx.tenant_id,
                auth_context=ctx,
                objective="Audit inventory balances and lot locations across facility wards",
                required_capability="inventory.stock_query",
                input_refs={"facility_id": facility_id},
                assigned_agent="InventoryAgent",
                is_read_only=True,
                dependencies=[],
            )
            st2 = SubTask(
                sub_task_id=f"{assigned_task_id}-st2",
                parent_task_id=assigned_task_id,
                tenant_context=ctx.tenant_id,
                auth_context=ctx,
                objective="Execute serialized GS1 GTIN quarantine lock and return-to-vendor containment",
                required_capability="specialist.recall_containment",
                input_refs={"batch_lot": params.get("batch_number", "BATCH-001"), "recall_class": params.get("recall_class", "CLASS_II")},
                assigned_agent="RecallContainmentAgent",
                is_read_only=False,
                dependencies=[st1.sub_task_id],
            )
            sub_tasks = [st1, st2]

        # Scenario 4: Supplier Disruption
        elif any(w in lower_obj for w in ["supplier", "otif", "disruption", "solvency", "vendor"]):
            st1 = SubTask(
                sub_task_id=f"{assigned_task_id}-st1",
                parent_task_id=assigned_task_id,
                tenant_context=ctx.tenant_id,
                auth_context=ctx,
                objective="Evaluate historical supplier OTIF fulfillment and financial solvency metrics",
                required_capability="specialist.supplier_risk_intelligence",
                input_refs={"supplier_id": params.get("supplier_id", "SUP-001"), "medicine_id": medicine_id},
                assigned_agent="SupplierRiskIntelligenceAgent",
                is_read_only=True,
                dependencies=[],
            )
            st2 = SubTask(
                sub_task_id=f"{assigned_task_id}-st2",
                parent_task_id=assigned_task_id,
                tenant_context=ctx.tenant_id,
                auth_context=ctx,
                objective="Audit existing safety buffer and reserve stock against lead-time uncertainty",
                required_capability="inventory.stock_query",
                input_refs={"facility_id": facility_id, "medicine_id": medicine_id},
                assigned_agent="InventoryAgent",
                is_read_only=True,
                dependencies=[st1.sub_task_id],
            )
            st3 = SubTask(
                sub_task_id=f"{assigned_task_id}-st3",
                parent_task_id=assigned_task_id,
                tenant_context=ctx.tenant_id,
                auth_context=ctx,
                objective="Formulate alternative dual-sourcing purchase order and policy verification",
                required_capability="procurement.policy_validation",
                input_refs={"medicine_id": medicine_id, "quantity": params.get("quantity", 500)},
                assigned_agent="ProcurementAgent",
                is_read_only=False,
                dependencies=[st2.sub_task_id],
            )
            sub_tasks = [st1, st2, st3]

        # Scenario 5: Sustainable Redistribution / Default Shortage
        else:
            st1 = SubTask(
                sub_task_id=f"{assigned_task_id}-st1",
                parent_task_id=assigned_task_id,
                tenant_context=ctx.tenant_id,
                auth_context=ctx,
                objective=f"Audit current stock balances and usable reserves for {medicine_id or 'medicine'}",
                required_capability="inventory.stock_query",
                input_refs={"facility_id": facility_id},
                assigned_agent="InventoryAgent",
                is_read_only=True,
                dependencies=[],
            )
            st2 = SubTask(
                sub_task_id=f"{assigned_task_id}-st2",
                parent_task_id=assigned_task_id,
                tenant_context=ctx.tenant_id,
                auth_context=ctx,
                objective="Calculate consumption burn velocity and projected deficit horizon",
                required_capability="demand.shortage_analysis",
                input_refs={"facility_id": facility_id, "medicine_id": medicine_id},
                assigned_agent="DemandAgent",
                is_read_only=True,
                dependencies=[st1.sub_task_id],
            )
            st3 = SubTask(
                sub_task_id=f"{assigned_task_id}-st3",
                parent_task_id=assigned_task_id,
                tenant_context=ctx.tenant_id,
                auth_context=ctx,
                objective="Evaluate candidate donor facilities and route transfer options",
                required_capability="redistribution.planning",
                input_refs={"destination_facility_id": facility_id, "medicine_id": medicine_id},
                assigned_agent="RedistributionAgent",
                is_read_only=False,
                dependencies=[st2.sub_task_id],
            )
            st4 = SubTask(
                sub_task_id=f"{assigned_task_id}-st4",
                parent_task_id=assigned_task_id,
                tenant_context=ctx.tenant_id,
                auth_context=ctx,
                objective="Calculate GLEC freight carbon emissions and milk-run consolidation savings",
                required_capability="specialist.eco_logistics",
                input_refs={"destination_facility_id": facility_id, "medicine_id": medicine_id},
                assigned_agent="EcoLogisticsAgent",
                is_read_only=True,
                dependencies=[st3.sub_task_id],
            )
            sub_tasks = [st1, st2, st3, st4]

        return OrchestratorTask(
            task_id=assigned_task_id,
            correlation_id=corr_id,
            tenant_id=ctx.tenant_id,
            auth_context=ctx,
            objective=objective,
            workflow_type=params.get("workflow_type", "ShortageResolution"),
            sub_tasks=sub_tasks,
            overall_status=TaskExecutionStatus.PENDING,
        )

    async def run(
        self,
        objective: str,
        facility_id: str | None = None,
        medicine_id: str | None = None,
        workflow_type: str = "ShortageResolution",
        parameters: dict[str, Any] | None = None,
        task_id: str | None = None,
        requester_id: str | None = None,
        organization_id: str | None = None,
        authorized_facility_ids: list[str] | None = None,
        correlation_id: str | None = None,
    ) -> dict[str, Any]:
        """Executes the coordinator workflow asynchronously under authoritative context."""
        params = dict(parameters or {})
        assigned_task_id = task_id or params.get("task_id") or f"task-{uuid4().hex[:8]}"
        corr_id = correlation_id or params.get("correlation_id") or f"corr-{uuid4().hex[:8]}"
        req_id = requester_id or params.get("user_id") or params.get("requester_id")
        org_id = organization_id or params.get("organization_id")
        auth_facilities = authorized_facility_ids or params.get("authorized_facility_ids") or ([] if not facility_id else [facility_id])

        role_param = str(params.get("user_role", "")).upper()
        viewport_param = params.get("viewport_context")

        # Decompose task into typed DAG subtasks
        auth_ctx = AuthorizationContext(
            requester_id=req_id or "anonymous",
            user_role=role_param or "STORE_OFFICER",
            organization_id=org_id,
            authorized_facility_ids=auth_facilities,
            tenant_id=params.get("tenant_id", "GLOBAL"),
        )
        decomposed_task = self.decompose_operational_task(
            objective=objective,
            auth_context=auth_ctx,
            facility_id=facility_id,
            medicine_id=medicine_id,
            parameters=params,
            task_id=assigned_task_id,
        )

        initial_state: CoordinatorState = {
            "task_id": assigned_task_id,
            "requester_id": req_id,
            "organization_id": org_id,
            "authorized_facility_ids": auth_facilities,
            "objective": objective,
            "facility_id": facility_id,
            "medicine_id": medicine_id,
            "workflow_type": workflow_type,
            "parameters": params,
            "user_role": role_param or "STORE_OFFICER",
            "viewport_context": viewport_param,
            "risk_level": "LOW_READ_ONLY",
            "security_status": "ALLOW",
            "security_flags": [],
            "intent": "",
            "urgency_level": "ROUTINE",
            "response_mode": "ROUTINE_OPERATIONAL",
            "language_detected": "en",
            "clarification_state": None,
            "sub_tasks": None,
            "plan": [],
            "structured_plan": None,
            "current_step": 0,
            "inventory_data": None,
            "shortage_analysis": None,
            "redistribution_proposal": None,
            "procurement_proposal": None,
            "policy_validation": None,
            "evidence_records": [],
            "confidence_assessment": None,
            "conflicts": [],
            "requires_approval": False,
            "approval_type": None,
            "approval_reason": None,
            "available_strategies": None,
            "proposed_action": None,
            "fulfilment_status": "PROPOSED",
            "verified_facts": [],
            "unresolved_exceptions": [],
            "next_steps": [],
            "final_recommendation": "",
            "structured_ui": None,
            "response_detail": "standard",
            "execution_events": [],
            "status": "RUNNING",
            "errors": [],
            "eco_logistics_result": None,
            "active_sub_tasks": [st.model_dump() for st in decomposed_task.sub_tasks],
            "pareto_alternatives": None,
            "hard_constraint_violations": [],
            "activity_stream": [],
        }

        try:
            config = {"configurable": {"thread_id": assigned_task_id}}
            final_state = await self.app.ainvoke(initial_state, config=config)

            # Evaluate EcoLogisticsAgent if redistribution was planned
            eco_dict = final_state.get("eco_logistics_result")
            redist_data = final_state.get("redistribution_proposal") or {}
            if not eco_dict and redist_data.get("feasible"):
                try:
                    eco_agent = EcoLogisticsAgent()
                    origin_fac = params.get("donor_facility_id") or "FAC-001"
                    dest_fac = params.get("destination_facility_id") or facility_id or "FAC-002"
                    med_id = medicine_id or params.get("medicine_id") or "MED-001"
                    qty = int(redist_data.get("quantity", 200))
                    eco_res = await eco_agent.run(
                        origin_facility_id=origin_fac,
                        destination_facility_id=dest_fac,
                        medicine_id=med_id,
                        quantity=qty,
                    )
                    eco_dict = eco_res.model_dump()
                except Exception as ex_eco:
                    logger.warning("EcoLogistics evaluation skipped: %s", ex_eco)

            # Build specialist sub_agents involved list
            sub_agents = []
            if final_state.get("inventory_data"):
                sub_agents.append("Inventory Audit Specialist")
            if final_state.get("shortage_analysis"):
                sub_agents.append("Demand & Shortage Specialist")
            if final_state.get("redistribution_proposal"):
                sub_agents.append("Stock Redistribution Specialist")
            if final_state.get("procurement_proposal"):
                sub_agents.append("Autonomous Procurement Specialist")
            if final_state.get("policy_validation"):
                sub_agents.append("Policy & Safety Gate")
            if final_state.get("cold_chain_assessment"):
                sub_agents.append("ColdChainComplianceAgent")
            if final_state.get("recall_containment_plan"):
                sub_agents.append("RecallContainmentAgent")
            if final_state.get("formulary_recommendation"):
                sub_agents.append("FormularyLogisticsAgent")
            if final_state.get("epidemic_foresight_brief"):
                sub_agents.append("EpidemicForesightAgent")
            if final_state.get("supplier_risk_evaluation"):
                sub_agents.append("SupplierRiskIntelligenceAgent")
            if eco_dict:
                sub_agents.append("EcoLogisticsAgent")
            if not sub_agents:
                sub_agents = ["Coordinator Agent"]

            # Multi-Objective Pareto Optimization across 10 dimensions
            pareto_alternatives = final_state.get("pareto_alternatives")
            hard_constraint_violations = list(final_state.get("hard_constraint_violations", []))

            if pareto_alternatives is None and (
                redist_data.get("feasible")
                or final_state.get("procurement_proposal")
                or params.get("evaluate_pareto")
            ):
                qty = int(params.get("quantity") or params.get("transfer_quantity") or 200)
                redist_hours = float(redist_data.get("estimated_transit_hours", 2.5)) if redist_data.get("feasible") else 4.0
                carbon_val = float(eco_dict.get("estimated_co2e_kg", 12.0)) if eco_dict else 12.0

                pathway_redist = OperationalPathway(
                    pathway_id="pathway-redistribution",
                    name="Inter-Facility Redistribution Transfer",
                    strategy_type=PathwayStrategyType.REDISTRIBUTION,
                    delivery_hours=redist_hours,
                    financial_cost_lkr=float(params.get("redistribution_cost_lkr", 15000.0)),
                    shelf_life_days=float(params.get("shelf_life_days", 180.0)),
                    donor_retained_buffer_pct=float(params.get("donor_retained_buffer_pct", 85.0)),
                    cold_chain_transit_risk=float(params.get("cold_chain_transit_risk", 0.02)),
                    cold_chain_urgency=float(params.get("cold_chain_urgency", 0.8)),
                    carbon_emissions_kg=carbon_val,
                    units_supplied=qty,
                    critical_stockout_risk=0.05,
                    supplier_reliability=1.0,
                    lead_time_uncertainty_hours=0.5,
                    operational_feasibility=0.95,
                )

                pathway_procure = OperationalPathway(
                    pathway_id="pathway-procurement",
                    name="Supplier Emergency Purchase Order",
                    strategy_type=PathwayStrategyType.EMERGENCY_PO,
                    delivery_hours=float(params.get("procurement_lead_hours", 48.0)),
                    financial_cost_lkr=float(params.get("procurement_cost_lkr", 55000.0)),
                    shelf_life_days=float(params.get("procurement_shelf_life_days", 365.0)),
                    donor_retained_buffer_pct=100.0,
                    cold_chain_transit_risk=float(params.get("procurement_cold_chain_risk", 0.05)),
                    cold_chain_urgency=0.1,
                    carbon_emissions_kg=float(params.get("procurement_carbon_kg", 85.0)),
                    units_supplied=qty,
                    critical_stockout_risk=0.25,
                    supplier_reliability=0.90,
                    lead_time_uncertainty_hours=4.0,
                    operational_feasibility=0.90,
                )

                candidate_pathways = [pathway_redist, pathway_procure]

                hard_constraints: List[HardConstraint] = []
                if "min_donor_buffer_pct" in params:
                    hard_constraints.append(
                        HardConstraint(
                            name="Donor Safety Buffer Retention",
                            dimension="donor_retained_buffer_pct",
                            operator=">=",
                            threshold=float(params["min_donor_buffer_pct"]),
                            description="Donor facility cannot breach minimum emergency retention buffer",
                        )
                    )
                if "max_delivery_hours" in params:
                    hard_constraints.append(
                        HardConstraint(
                            name="Maximum Permitted Delivery Lead-Time",
                            dimension="delivery_hours",
                            operator="<=",
                            threshold=float(params["max_delivery_hours"]),
                            description="Delivery arrival must satisfy emergency SLA",
                        )
                    )

                pareto_engine = ParetoOptimizationEngine()
                pareto_res = pareto_engine.optimize(
                    pathways=candidate_pathways,
                    hard_constraints=hard_constraints,
                )
                pareto_alternatives = [alt.model_dump() for alt in pareto_res.feasible_alternatives]
                for excluded in pareto_res.excluded_alternatives:
                    for v in excluded.violations:
                        hard_constraint_violations.append(v.reason)

            # Build Dynamic Observable Activity Stream (Strictly NO CoT monologue)
            stream_mgr = ActivityStreamManager()
            stream_mgr.agent_started("CoordinatorAgent", objective=objective, progress_pct=10)

            if final_state.get("cold_chain_assessment"):
                stream_mgr.tool_invoked("ColdChainComplianceAgent", "sensor_telemetry_tool", "Analyzing temperature excursion evidence", progress_pct=30)
                stream_mgr.evidence_recorded("ColdChainComplianceAgent", "MKT-TELEMETRY", f"MKT evaluated: {final_state['cold_chain_assessment'].get('mkt_celsius', 'N/A')} C", progress_pct=40)
                stream_mgr.agent_completed("ColdChainComplianceAgent", f"Action: {final_state['cold_chain_assessment'].get('action', 'MAINTAIN')}", progress_pct=45)

            if final_state.get("recall_containment_plan"):
                stream_mgr.tool_invoked("RecallContainmentAgent", "gs1_traceability_tool", "Checking affected batch traceability across ward inventories", progress_pct=30)
                stream_mgr.evidence_recorded("RecallContainmentAgent", "GS1-TRACE", f"Batch {final_state['recall_containment_plan'].get('batch_number')} locked", progress_pct=40)
                stream_mgr.agent_completed("RecallContainmentAgent", f"Quarantined {final_state['recall_containment_plan'].get('total_quarantined_units')} units", progress_pct=45)

            if final_state.get("epidemic_foresight_brief"):
                stream_mgr.tool_invoked("EpidemicForesightAgent", "seir_model_tool", "Evaluating demand scenarios and SEIR transmission multipliers", progress_pct=30)
                stream_mgr.agent_completed("EpidemicForesightAgent", f"Surge multiplier: {final_state['epidemic_foresight_brief'].get('surge_multiplier')}x", progress_pct=45)

            if final_state.get("supplier_risk_evaluation"):
                stream_mgr.tool_invoked("SupplierRiskIntelligenceAgent", "supplier_otif_tool", "Comparing supplier reliability and OTIF fulfillment history", progress_pct=30)
                stream_mgr.agent_completed("SupplierRiskIntelligenceAgent", f"Vulnerability score: {final_state['supplier_risk_evaluation'].get('vulnerability_score')}", progress_pct=45)

            if final_state.get("inventory_data"):
                stream_mgr.tool_invoked("InventoryAgent", "inventory_query_tool", "Auditing on-hand stock and batch balances", progress_pct=25)

            if final_state.get("shortage_analysis"):
                stream_mgr.tool_invoked("DemandAgent", "consumption_velocity_tool", "Computing consumption velocity and days-of-supply horizon", progress_pct=35)

            if final_state.get("redistribution_proposal"):
                stream_mgr.tool_invoked("RedistributionAgent", "candidate_facility_tool", "Assessing feasible redistribution options from regional donor facilities", progress_pct=50)

            if eco_dict:
                stream_mgr.tool_invoked("EcoLogisticsAgent", "glec_carbon_calculator_tool", f"Assessing GLEC freight emissions: {eco_dict.get('estimated_co2e_kg')} kg CO2e ({eco_dict.get('savings_pct')}% savings)", progress_pct=65)
                stream_mgr.agent_completed("EcoLogisticsAgent", f"Recommendation: {eco_dict.get('consolidation_recommendation')}", progress_pct=70)

            if pareto_alternatives:
                top_rec = pareto_alternatives[0].get("pathway", {}).get("name", "Rank 1")
                stream_mgr.pareto_evaluated(len(pareto_alternatives), len(hard_constraint_violations), top_rec, progress_pct=80)

            if final_state.get("requires_approval"):
                stream_mgr.approval_requested(
                    approval_type=final_state.get("approval_type") or "ManagerAuthorization",
                    reason=final_state.get("approval_reason") or "Consequential operational action requires sign-off",
                    progress_pct=90,
                )

            stream_mgr.orchestration_complete(assigned_task_id, "Multi-agent coordination plan synthesized successfully")

            final_rec = final_state.get("final_recommendation", "")
            structured_ui = final_state.get("structured_ui") or UIEngine.generate_ui_response(
                final_state=final_state,
                message_text=final_rec,
            )

            return {
                # Canonical & legacy contract fields
                "intent": final_state.get("intent", "Clarification"),
                "plan": final_state.get("plan", []),
                "requires_approval": final_state.get("requires_approval", False),
                "approval_type": final_state.get("approval_type"),
                "approval_reason": final_state.get("approval_reason", ""),
                "available_strategies": final_state.get("available_strategies"),
                "final_recommendation": final_rec,
                "structured_ui": structured_ui,
                "inventory_data": final_state.get("inventory_data"),
                "shortage_analysis": final_state.get("shortage_analysis"),
                "redistribution_proposal": final_state.get("redistribution_proposal"),
                "procurement_proposal": final_state.get("procurement_proposal"),
                "policy_validation": final_state.get("policy_validation"),
                "cold_chain_assessment": final_state.get("cold_chain_assessment"),
                "recall_containment_plan": final_state.get("recall_containment_plan"),
                "formulary_recommendation": final_state.get("formulary_recommendation"),
                "epidemic_foresight_brief": final_state.get("epidemic_foresight_brief"),
                "supplier_risk_evaluation": final_state.get("supplier_risk_evaluation"),
                "sub_agents_involved": sub_agents,
                "response_detail": final_state.get("response_detail", "standard"),
                "execution_events": final_state.get("execution_events", []),
                "status": final_state.get("status", "SUCCESS"),
                # Enterprise structured contracts
                "task_id": final_state.get("task_id", assigned_task_id),
                "correlation_id": corr_id,
                "risk_level": final_state.get("risk_level", "LOW_READ_ONLY"),
                "security_status": final_state.get("security_status", "ALLOW"),
                "security_flags": final_state.get("security_flags", []),
                "structured_plan": final_state.get("structured_plan"),
                "evidence_records": final_state.get("evidence_records", []),
                "confidence_assessment": final_state.get("confidence_assessment"),
                "proposed_action": final_state.get("proposed_action"),
                "fulfilment_status": final_state.get("fulfilment_status", "PROPOSED"),
                "verified_facts": final_state.get("verified_facts", []),
                "conflicts": final_state.get("conflicts", []),
                "unresolved_exceptions": final_state.get("unresolved_exceptions", []),
                "next_steps": final_state.get("next_steps", []),
                "urgency_level": final_state.get("urgency_level", "ROUTINE"),
                "response_mode": final_state.get("response_mode", "ROUTINE_OPERATIONAL"),
                "language_detected": final_state.get("language_detected", "en"),
                "clarification_state": final_state.get("clarification_state"),
                "sub_tasks": final_state.get("sub_tasks"),
                "errors": final_state.get("errors", []),
                # Package 06 Extensions
                "eco_logistics_result": eco_dict,
                "active_sub_tasks": [st.model_dump() for st in decomposed_task.sub_tasks],
                "pareto_alternatives": pareto_alternatives,
                "hard_constraint_violations": hard_constraint_violations,
                "activity_stream": stream_mgr.to_serializable(),
            }
        except Exception as ex:
            logger.error("CoordinatorAgent execution error: %s", ex, exc_info=True)
            fail_rec = (
                "I could not complete that check because the Aserona AI service "
                "encountered an internal error. No stock figures, forecasts or "
                "shortage results are reported and nothing was changed. "
                "Please try again shortly; if it persists, contact support."
            )
            fail_state = {
                "intent": "AgentFailure",
                "status": "FAILED",
                "errors": ["The agent orchestration failed internally. See the service log for the trace."],
                "correlation_id": corr_id,
            }
            fail_ui = UIEngine.generate_ui_response(
                final_state=fail_state,
                message_text=fail_rec,
            )
            return {
                "intent": "AgentFailure",
                "plan": [
                    "Step 1: Agent orchestration error detected",
                    "Step 2: Error reported to client without fabricating tool execution",
                ],
                "requires_approval": False,
                "approval_type": None,
                "approval_reason": "",
                "final_recommendation": fail_rec,
                "structured_ui": fail_ui,
                "status": "FAILED",
                "errors": ["The agent orchestration failed internally. See the service log for the trace."],
                "execution_events": [
                    {
                        "step_order": 1,
                        "step_name": "Agent execution failure",
                        "status": "FAILED",
                        "error": "The agent orchestration failed internally.",
                    }
                ],
                "task_id": assigned_task_id,
                "correlation_id": corr_id,
                "risk_level": "LOW_READ_ONLY",
                "security_status": "ALLOW",
                "security_flags": [],
                "structured_plan": None,
                "evidence_records": [],
                "confidence_assessment": None,
                "proposed_action": None,
                "fulfilment_status": "FAILED_OR_CANCELLED",
                "verified_facts": [],
                "conflicts": [],
                "unresolved_exceptions": ["Internal agent orchestration failure."],
                "next_steps": ["Retry operation with valid inputs or contact system administrator."],
                "eco_logistics_result": None,
                "active_sub_tasks": [st.model_dump() for st in decomposed_task.sub_tasks],
                "pareto_alternatives": None,
                "hard_constraint_violations": [],
                "activity_stream": [],
            }

    async def get_task_checkpoint(self, task_id: str) -> dict[str, Any] | None:
        """Retrieve persisted checkpoint state for an active, paused, or completed task."""
        try:
            config = {"configurable": {"thread_id": task_id}}
            snapshot = self.app.get_state(config)
            return snapshot.values if snapshot and snapshot.values else None
        except Exception:
            return None

    async def resume_task(self, task_id: str, updates: dict[str, Any] | None = None) -> dict[str, Any]:
        """Resume execution of a paused or interrupted task after human approval."""
        config = {"configurable": {"thread_id": task_id}}
        return await self.app.ainvoke(updates or {}, config=config)

    async def run_stream(
        self,
        objective: str,
        facility_id: str | None = None,
        medicine_id: str | None = None,
        workflow_type: str = "ShortageResolution",
        parameters: dict[str, Any] | None = None,
        task_id: str | None = None,
        requester_id: str | None = None,
        organization_id: str | None = None,
        authorized_facility_ids: list[str] | None = None,
        correlation_id: str | None = None,
    ):
        """Streams living cognitive states and final execution directive as SSE payloads."""
        params = dict(parameters or {})
        assigned_task_id = task_id or params.get("task_id") or f"task-{uuid4().hex[:8]}"
        corr_id = correlation_id or params.get("correlation_id") or f"corr-{uuid4().hex[:8]}"
        req_id = requester_id or params.get("user_id") or params.get("requester_id")
        org_id = organization_id or params.get("organization_id")
        auth_facilities = authorized_facility_ids or params.get("authorized_facility_ids") or ([] if not facility_id else [facility_id])
        role_param = str(params.get("user_role", "")).upper()
        viewport_param = params.get("viewport_context")

        self.workflow.reset_loop_guard()

        PHRASING_MAP = {
            "analyze_intent": ("Mulling clinical intent", "Mulling clinical requisition and analyzing domain intent...", 15),
            "audit_inventory": ("Inventory Audit", "Auditing facility stock balances, active batches, and FEFO expiry horizons...", 30),
            "evaluate_cold_chain": ("ColdChainComplianceAgent", "Excurring cold-chain thermal kinetics and Arrhenius degradation horizons...", 50),
            "contain_recall": ("RecallContainmentAgent", "Sleuthing serialized GS1 GTINs across ward inventories for batch recall...", 55),
            "evaluate_formulary": ("FormularyLogisticsAgent", "Evaluating generic bio-equivalence and ATC classification alternatives...", 55),
            "forecast_epidemic_surge": ("EpidemicForesightAgent", "Simulating regional epidemic transmission wave multipliers and buffer depletion...", 55),
            "evaluate_supplier_risk": ("SupplierRiskIntelligenceAgent", "Scrutinizing supplier solvency, lead-time variance, and raw material bottlenecks...", 55),
            "analyze_demand": ("Demand & Shortage", "Calculating consumption velocity, burn rate, and days-of-supply horizon...", 45),
            "evaluate_redistribution": ("EcoLogistics & Redistribution", "Optimizing route consolidation and calculating freight carbon reduction...", 65),
            "evaluate_procurement": ("Autonomous Procurement", "Formulating procurement requisition, supplier allocation, and EDI 850 quotes...", 75),
            "validate_policies": ("Regulatory Compliance", "Verifying regulatory compliance, non-clinical boundary, and dual-signature gates...", 85),
            "synthesize_plan": ("Pareto Synthesis", "Synthesizing Pareto distribution protocols and generating executive directive...", 95),
        }

        # Yield initial cognitive state
        yield {
            "event": "cognitive_state",
            "task_id": assigned_task_id,
            "correlation_id": corr_id,
            "phase": "Mulling clinical intent",
            "phrase": "Mulling clinical requisition and analyzing domain intent...",
            "progress": 10,
        }

        initial_state: CoordinatorState = {
            "task_id": assigned_task_id,
            "requester_id": req_id,
            "organization_id": org_id,
            "authorized_facility_ids": auth_facilities,
            "objective": objective,
            "facility_id": facility_id,
            "medicine_id": medicine_id,
            "workflow_type": workflow_type,
            "parameters": params,
            "user_role": role_param or "STORE_OFFICER",
            "viewport_context": viewport_param,
            "risk_level": "LOW_READ_ONLY",
            "security_status": "ALLOW",
            "security_flags": [],
            "intent": "",
            "urgency_level": "ROUTINE",
            "response_mode": "ROUTINE_OPERATIONAL",
            "language_detected": "en",
            "clarification_state": None,
            "sub_tasks": None,
            "plan": [],
            "structured_plan": None,
            "current_step": 0,
            "inventory_data": None,
            "shortage_analysis": None,
            "redistribution_proposal": None,
            "procurement_proposal": None,
            "policy_validation": None,
            "cold_chain_assessment": None,
            "recall_containment_plan": None,
            "formulary_recommendation": None,
            "epidemic_foresight_brief": None,
            "supplier_risk_evaluation": None,
            "evidence_records": [],
            "confidence_assessment": None,
            "conflicts": [],
            "requires_approval": False,
            "approval_type": None,
            "approval_reason": None,
            "available_strategies": None,
            "proposed_action": None,
            "fulfilment_status": "PENDING_EXECUTION",
            "verified_facts": [],
            "unresolved_exceptions": [],
            "next_steps": [],
            "final_recommendation": "",
            "status": "RUNNING",
            "task_result_status": "EXECUTING",
            "selected_capabilities": [],
            "correlation_id": corr_id,
            "delegation_depth": 0,
            "retry_count": 0,
            "errors": [],
            "response_detail": "standard",
            "execution_events": [],
            "eco_logistics_result": None,
            "active_sub_tasks": [],
            "pareto_alternatives": None,
            "hard_constraint_violations": [],
            "activity_stream": [],
        }

        config = {"configurable": {"thread_id": assigned_task_id}}

        try:
            latest_state = initial_state
            async for step in self.app.astream(initial_state, config=config):
                for node_name, node_output in step.items():
                    if isinstance(node_output, dict):
                        latest_state.update(node_output)
                    if node_name in PHRASING_MAP:
                        phase, phrase, progress = PHRASING_MAP[node_name]
                        yield {
                            "event": "cognitive_state",
                            "task_id": assigned_task_id,
                            "correlation_id": corr_id,
                            "phase": phase,
                            "phrase": phrase,
                            "progress": progress,
                            "active_subagent": node_name,
                        }

            full_result = await self.run(
                objective=objective,
                facility_id=facility_id,
                medicine_id=medicine_id,
                workflow_type=workflow_type,
                parameters=params,
                task_id=assigned_task_id,
                requester_id=req_id,
                organization_id=org_id,
                authorized_facility_ids=auth_facilities,
                correlation_id=corr_id,
            )

            yield {
                "event": "result",
                "task_id": assigned_task_id,
                "correlation_id": corr_id,
                "data": full_result,
            }
            yield {
                "event": "complete",
                "task_id": assigned_task_id,
                "correlation_id": corr_id,
            }

        except Exception as ex:
            logger.error("Error during coordinator streaming execution: %s", ex, exc_info=True)
            yield {
                "event": "error",
                "task_id": assigned_task_id,
                "correlation_id": corr_id,
                "error": str(ex),
            }
