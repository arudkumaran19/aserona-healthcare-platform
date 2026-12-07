"""Aserona Specialist Agent Registry.

Maintains the authoritative registry of all 10 specialist agents and the shared CoordinatorAgent:
1. DemandAgent
2. InventoryAgent
3. ProcurementAgent
4. RedistributionAgent
5. ColdChainComplianceAgent
6. EpidemicSurgeAgent
7. RecallContainmentAgent
8. SupplierRiskIntelligenceAgent
9. FormularyLogisticsAgent
10. EcoLogisticsAgent
Coordinator: Shared CoordinatorAgent

Documents responsibilities, allowed tools, required inputs, output schemas,
permissions, and operational limitations for each agent.
"""

from __future__ import annotations

import logging
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field

logger = logging.getLogger(__name__)


class AgentDefinition(BaseModel):
    """Specification of an operational agent in the Aserona multi-agent platform."""
    model_config = ConfigDict(populate_by_name=True, frozen=True)

    agent_id: str = Field(..., description="Unique machine-readable agent identifier")
    name: str = Field(..., description="Human-readable agent title")
    role: str = Field(..., description="Specialist role category")
    responsibilities: List[str] = Field(default_factory=list, description="Core clinical and supply domain tasks")
    allowed_tools: List[str] = Field(default_factory=list, description="Permitted backend API and math tools")
    capabilities: List[str] = Field(default_factory=list, description="Registered capability IDs owned by this agent")
    required_inputs: List[str] = Field(default_factory=list, description="Mandatory input parameters")
    output_schema: Dict[str, Any] = Field(default_factory=dict, description="Expected schema of returned result")
    permissions: List[str] = Field(default_factory=list, description="Required RBAC roles to invoke this agent")
    limitations: List[str] = Field(default_factory=list, description="Strict boundaries and non-clinical guardrails")
    is_read_only: bool = Field(default=True, description="True if agent cannot propose binding state mutations")


class AgentRegistry:
    """Registry managing the 10 specialist agents and shared coordinator."""

    def __init__(self) -> None:
        self._agents: Dict[str, AgentDefinition] = {}
        self._register_default_agents()

    def register(self, agent: AgentDefinition) -> None:
        """Registers an agent definition, preventing duplicate registrations."""
        if not agent.agent_id or not agent.agent_id.strip():
            raise ValueError("Agent identifier cannot be empty.")
        if agent.agent_id in self._agents:
            raise ValueError(f"Duplicate agent identifier: '{agent.agent_id}' is already registered.")
        self._agents[agent.agent_id] = agent
        logger.debug("Registered agent: id='%s', name='%s'", agent.agent_id, agent.name)

    def get(self, agent_id: str) -> AgentDefinition:
        """Retrieves an agent by its ID."""
        if agent_id not in self._agents:
            raise KeyError(f"Agent '{agent_id}' not found in registry.")
        return self._agents[agent_id]

    def has(self, agent_id: str) -> bool:
        """Checks if an agent ID is registered."""
        return agent_id in self._agents

    def list_all(self) -> List[AgentDefinition]:
        """Lists all registered agents including the coordinator."""
        return list(self._agents.values())

    def list_specialists(self) -> List[AgentDefinition]:
        """Lists the 10 specialist agents excluding the coordinator."""
        return [a for a in self._agents.values() if a.agent_id != "coordinator"]

    def get_coordinator(self) -> AgentDefinition:
        """Retrieves the shared CoordinatorAgent definition."""
        return self._agents["coordinator"]

    def find_by_capability(self, capability_id: str) -> Optional[AgentDefinition]:
        """Finds the agent that owns a given capability."""
        for agent in self._agents.values():
            if capability_id in agent.capabilities:
                return agent
        return None

    def _register_default_agents(self) -> None:
        """Registers the 10 specialist agents and shared coordinator."""

        # 1. DemandAgent
        self.register(
            AgentDefinition(
                agent_id="demand_agent",
                name="DemandAgent",
                role="Demand & Consumption Velocity Specialist",
                responsibilities=[
                    "Calculate historical consumption velocity and daily burn rate",
                    "Forecast future demand horizons (30, 60, 90 days)",
                    "Estimate stockout dates and deficit quantities",
                    "Calibrate forecast accuracy using Brier score tracking",
                ],
                allowed_tools=[
                    "demand_forecast_tool",
                    "consumption_velocity_tool",
                    "stockout_horizon_tool",
                    "brier_calibration_tool",
                ],
                capabilities=["demand.shortage_analysis", "intelligence.forecast_calibration"],
                required_inputs=["facility_id", "medicine_id"],
                output_schema={
                    "type": "object",
                    "properties": {
                        "shortage_detected": {"type": "boolean"},
                        "days_of_supply": {"type": "number"},
                        "deficit_quantity": {"type": "number"},
                    },
                },
                permissions=["StoreOfficer", "FacilityManager", "Admin"],
                limitations=[
                    "Read-only analytical evaluations; cannot create binding purchase orders",
                    "Relies on historical dispensation accuracy without clinical diagnostics",
                ],
                is_read_only=True,
            )
        )

        # 2. InventoryAgent
        self.register(
            AgentDefinition(
                agent_id="inventory_agent",
                name="InventoryAgent",
                role="Inventory Audit & FEFO Shelf-Life Specialist",
                responsibilities=[
                    "Audit facility on-hand stock balances across wards and central stores",
                    "Track batch lot identifiers, expiry horizons, and usable reserves",
                    "Enforce First-Expired-First-Out (FEFO) dispensing order",
                    "Identify at-risk stock approaching expiry horizons",
                ],
                allowed_tools=[
                    "inventory_query_tool",
                    "batch_lots_tool",
                    "expiry_audit_tool",
                    "fefo_ranking_tool",
                ],
                capabilities=["inventory.stock_query", "inventory.expiry_prevention"],
                required_inputs=["facility_id"],
                output_schema={
                    "type": "object",
                    "properties": {
                        "available_quantity": {"type": "number"},
                        "batches": {"type": "array"},
                        "expiring_soon_count": {"type": "integer"},
                    },
                },
                permissions=["StoreOfficer", "FacilityManager", "Admin"],
                limitations=[
                    "Read-only inventory audit; cannot adjust physical stock without dual authorization",
                    "Must verify batch numbers against authoritative ERP database",
                ],
                is_read_only=True,
            )
        )

        # 3. ProcurementAgent
        self.register(
            AgentDefinition(
                agent_id="procurement_agent",
                name="ProcurementAgent",
                role="Autonomous Procurement & Policy Validation Specialist",
                responsibilities=[
                    "Validate proposed orders against facility budgets and emergency procurement policies",
                    "Formulate draft purchase orders and evaluate supplier lead times",
                    "Generate EDI 850 quote specifications and cost projections",
                    "Arbitrate supplier quotas and emergency purchasing thresholds",
                ],
                allowed_tools=[
                    "procurement_validation_tool",
                    "purchase_order_draft_tool",
                    "budget_check_tool",
                    "emergency_policy_tool",
                ],
                capabilities=["procurement.policy_validation"],
                required_inputs=["medicine_id", "quantity"],
                output_schema={
                    "type": "object",
                    "properties": {
                        "policy_passed": {"type": "boolean"},
                        "draft_po_id": {"type": "string"},
                        "estimated_cost_lkr": {"type": "number"},
                    },
                },
                permissions=["SupplierOfficer", "FacilityManager", "Admin"],
                limitations=[
                    "Proposes draft purchase orders only; cannot commit binding funds without human approval",
                    "Requires dual authorization for commitments exceeding statutory thresholds",
                ],
                is_read_only=False,
            )
        )

        # 4. RedistributionAgent
        self.register(
            AgentDefinition(
                agent_id="redistribution_agent",
                name="RedistributionAgent",
                role="Inter-Facility Stock Redistribution Specialist",
                responsibilities=[
                    "Discover regional candidate donor facilities with authentic surplus stock",
                    "Calculate transfer distance, transit duration, and route feasibility",
                    "Protect donor facility safety buffers against secondary stockouts",
                    "Formulate staged transfer proposals for bilateral facility approval",
                ],
                allowed_tools=[
                    "candidate_facility_tool",
                    "transfer_proposal_tool",
                    "haversine_distance_tool",
                    "safety_buffer_tool",
                ],
                capabilities=["redistribution.planning", "logistics.route_optimization"],
                required_inputs=["destination_facility_id", "medicine_id", "requested_quantity"],
                output_schema={
                    "type": "object",
                    "properties": {
                        "feasible": {"type": "boolean"},
                        "donor_facility": {"type": "string"},
                        "transfer_quantity": {"type": "integer"},
                        "transit_hours": {"type": "number"},
                    },
                },
                permissions=["FacilityManager", "Admin"],
                limitations=[
                    "Proposes transfers only; cannot execute vehicle dispatch without receiving facility sign-off",
                    "Donor facility retention buffer constraint is strictly enforced",
                ],
                is_read_only=False,
            )
        )

        # 5. ColdChainComplianceAgent
        self.register(
            AgentDefinition(
                agent_id="cold_chain_compliance_agent",
                name="ColdChainComplianceAgent",
                role="Cold-Chain Integrity & Excursion Assessment Specialist",
                responsibilities=[
                    "Evaluate real-time IoT temperature sensor telemetry streams",
                    "Calculate Mean Kinetic Temperature (MKT) across excursion windows",
                    "Determine Arrhenius thermal degradation and remaining shelf-life impact",
                    "Recommend disposition: continue use, priority burn, or mandatory quarantine",
                ],
                allowed_tools=[
                    "sensor_telemetry_tool",
                    "mkt_calculation_tool",
                    "arrhenius_degradation_tool",
                    "stability_budget_tool",
                ],
                capabilities=["specialist.cold_chain_compliance"],
                required_inputs=["medicine_id", "temperature_readings"],
                output_schema={
                    "type": "object",
                    "properties": {
                        "action": {"type": "string"},
                        "mkt_celsius": {"type": "number"},
                        "excursion_duration_hours": {"type": "number"},
                    },
                },
                permissions=["StoreOfficer", "FacilityManager", "Admin"],
                limitations=[
                    "Advisory disposition only; cannot authorize medicine disposal without Pharmacist-in-Charge sign-off",
                    "Requires calibrated temperature sensor inputs",
                ],
                is_read_only=True,
            )
        )

        # 6. EpidemicSurgeAgent
        self.register(
            AgentDefinition(
                agent_id="epidemic_surge_agent",
                name="EpidemicSurgeAgent",
                role="Epidemic Foresight & Surge Pre-Positioning Specialist",
                responsibilities=[
                    "Analyze disease surveillance streams and regional syndromic alerts",
                    "Execute SEIR epidemic transmission simulations and calculate R0 multipliers",
                    "Project 14-day wave demand multipliers for critical therapeutic categories",
                    "Formulate proactive safety buffer pre-positioning recommendations",
                ],
                allowed_tools=[
                    "surveillance_stream_tool",
                    "seir_model_tool",
                    "surge_multiplier_tool",
                    "prepositioning_solver_tool",
                ],
                capabilities=["specialist.epidemic_surge"],
                required_inputs=["region", "disease_indicator"],
                output_schema={
                    "type": "object",
                    "properties": {
                        "surge_multiplier": {"type": "number"},
                        "projected_deficit": {"type": "number"},
                        "preposition_strategy": {"type": "string"},
                    },
                },
                permissions=["FacilityManager", "Admin"],
                limitations=[
                    "Epidemiological projections are probabilistic advisory forecasts",
                    "Does not override ministry public health directives",
                ],
                is_read_only=True,
            )
        )

        # 7. RecallContainmentAgent
        self.register(
            AgentDefinition(
                agent_id="recall_containment_agent",
                name="RecallContainmentAgent",
                role="Serialized Product Recall & Quarantine Containment Specialist",
                responsibilities=[
                    "Trace serialized GS1 GTIN-14 and batch lots across ward inventories",
                    "Execute instantaneous 21 CFR Part 11 compliant digital inventory freeze",
                    "Calculate blast radius of dispensed vs remaining affected units",
                    "Formulate reverse-logistics containment and return-to-vendor protocols",
                ],
                allowed_tools=[
                    "gs1_traceability_tool",
                    "batch_quarantine_lock_tool",
                    "reverse_logistics_tool",
                    "blast_radius_tool",
                ],
                capabilities=["specialist.recall_containment"],
                required_inputs=["batch_lot", "recall_class"],
                output_schema={
                    "type": "object",
                    "properties": {
                        "quarantine_status": {"type": "string"},
                        "units_locked": {"type": "integer"},
                        "facilities_affected": {"type": "array"},
                    },
                },
                permissions=["Admin"],
                limitations=[
                    "Digital quarantine lock requires dual administrative verification",
                    "Class I recalls must notify Chief Pharmacist immediately",
                ],
                is_read_only=False,
            )
        )

        # 8. SupplierRiskIntelligenceAgent
        self.register(
            AgentDefinition(
                agent_id="supplier_risk_intelligence_agent",
                name="SupplierRiskIntelligenceAgent",
                role="Dual-Source Supplier Risk & Performance Specialist",
                responsibilities=[
                    "Calculate historical On-Time In-Full (OTIF) fulfillment rates",
                    "Assess vendor financial solvency, lead-time variance, and risk rating",
                    "Formulate dynamic dual-sourcing splits (e.g. 70/30 or 60/40)",
                    "Identify single-point-of-failure dependencies in supply chains",
                ],
                allowed_tools=[
                    "supplier_otif_tool",
                    "solvency_scorecard_tool",
                    "dual_sourcing_solver_tool",
                    "lead_time_variance_tool",
                ],
                capabilities=["specialist.supplier_risk_intelligence", "procurement.supplier_risk"],
                required_inputs=["supplier_id", "medicine_id"],
                output_schema={
                    "type": "object",
                    "properties": {
                        "risk_rating": {"type": "string"},
                        "otif_score": {"type": "number"},
                        "dual_sourcing_recommended": {"type": "boolean"},
                    },
                },
                permissions=["SupplierOfficer", "FacilityManager", "Admin"],
                limitations=[
                    "Financial solvency scores rely on periodic audited accounting filings",
                    "Read-only advisory analysis",
                ],
                is_read_only=True,
            )
        )

        # 9. FormularyLogisticsAgent
        self.register(
            AgentDefinition(
                agent_id="formulary_logistics_agent",
                name="FormularyLogisticsAgent",
                role="Formulary Equivalence & Therapeutic Substitution Specialist",
                responsibilities=[
                    "Match generic alternatives using WHO NEML and ATC level 4 classifications",
                    "Assess bio-equivalence, dosage form conversion, and bioavailability",
                    "Flag narrow therapeutic index medicines requiring clinical approval",
                    "Formulate therapeutic substitution proposals when brand stockouts occur",
                ],
                allowed_tools=[
                    "who_neml_lookup_tool",
                    "atc_classification_tool",
                    "bioequivalence_tool",
                    "dosage_conversion_tool",
                ],
                capabilities=["specialist.formulary_logistics"],
                required_inputs=["medicine_id", "shortage_quantity"],
                output_schema={
                    "type": "object",
                    "properties": {
                        "generic_alternatives": {"type": "array"},
                        "atc_code": {"type": "string"},
                        "substitution_permitted": {"type": "boolean"},
                    },
                },
                permissions=["FacilityManager", "Admin"],
                limitations=[
                    "Never prescribes, diagnoses, or recommends off-label regimens",
                    "Bioequivalence findings require Pharmacy & Therapeutics (P&T) sign-off",
                ],
                is_read_only=True,
            )
        )

        # 10. EcoLogisticsAgent
        self.register(
            AgentDefinition(
                agent_id="eco_logistics_agent",
                name="EcoLogisticsAgent",
                role="Eco-Logistics Sustainable Redistribution Specialist",
                responsibilities=[
                    "Evaluate candidate redistribution routes under GLEC v3.0 / ISO 14083 carbon accounting",
                    "Compare consolidated multi-facility milk-runs against direct dedicated dispatches",
                    "Calculate vehicle transport CO2e emissions and percentage savings",
                    "Recommend route consolidation options without compromising delivery SLA",
                ],
                allowed_tools=[
                    "glec_carbon_calculator_tool",
                    "milk_run_optimizer_tool",
                    "route_emission_lookup_tool",
                ],
                capabilities=["specialist.eco_logistics"],
                required_inputs=["origin_facility_id", "destination_facility_id", "medicine_id"],
                output_schema={
                    "type": "object",
                    "properties": {
                        "estimated_co2e_kg": {"type": "number"},
                        "savings_pct": {"type": "number"},
                        "consolidation_recommendation": {"type": "string"},
                    },
                },
                permissions=["FacilityManager", "Admin"],
                limitations=[
                    "Deterministic calculations; requires no external web services",
                    "Hard Constraint: Cold-chain integrity and delivery urgency take absolute priority over carbon savings",
                ],
                is_read_only=True,
            )
        )

        # Shared CoordinatorAgent
        self.register(
            AgentDefinition(
                agent_id="coordinator",
                name="CoordinatorAgent",
                role="Shared Multi-Agent Orchestration & Governance Controller",
                responsibilities=[
                    "Decompose operational requests into typed DAG subtasks with dependency graphs",
                    "Route subtasks to appropriate specialist agents based on capability registry",
                    "Execute multi-objective Pareto optimization across 10 trade-off dimensions",
                    "Enforce zero-trust tenant isolation, RBAC boundaries, and non-clinical guardrails",
                    "Manage human approval checkpoints and emit activity stream telemetry (no CoT monologue)",
                ],
                allowed_tools=[
                    "orchestration_engine",
                    "pareto_optimization_engine",
                    "activity_stream_manager",
                    "input_guard",
                    "loop_guard",
                ],
                capabilities=["nlp.coordinator_query", "safety.boundary_handling", "security.audit_monitoring"],
                required_inputs=["objective"],
                output_schema={
                    "type": "object",
                    "properties": {
                        "final_recommendation": {"type": "string"},
                        "requires_approval": {"type": "boolean"},
                        "structured_ui": {"type": "object"},
                    },
                },
                permissions=["StoreOfficer", "FacilityManager", "SupplierOfficer", "Admin"],
                limitations=[
                    "Shared orchestration layer; does not replace or reduce ownership of specialist agents",
                    "Never bypasses backend authorization or dual-approval mandates",
                ],
                is_read_only=False,
            )
        )


_agent_registry: Optional[AgentRegistry] = None


def get_agent_registry() -> AgentRegistry:
    """Returns the singleton AgentRegistry instance."""
    global _agent_registry
    if _agent_registry is None:
        _agent_registry = AgentRegistry()
    return _agent_registry

