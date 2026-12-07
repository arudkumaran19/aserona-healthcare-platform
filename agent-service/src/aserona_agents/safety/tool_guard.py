"""Tool allow-list and parameter boundary enforcement.

Implements Section 8.4 tool-boundary security:
- Strict allow-lists for all specialist capabilities and coordinator.
- Enforcement of least privilege outside the LLM.
- Parameter schema validation and quantity bounds checking.
- Prevention of unauthorized access to sensitive records or mutating operations.
"""

from __future__ import annotations

import logging
from typing import Any, Mapping

logger = logging.getLogger(__name__)


class ToolNotAllowedError(PermissionError):
    """Raised when an agent attempts a tool outside its declared allow-list."""

    def __init__(self, agent: str, tool: str) -> None:
        super().__init__(f"Agent '{agent}' is not permitted to call tool '{tool}'.")
        self.agent = agent
        self.tool = tool


class ToolParameterError(ValueError):
    """Raised when tool arguments breach physical bounds or authorization scope."""

    def __init__(self, tool: str, detail: str) -> None:
        super().__init__(f"Tool '{tool}' parameter validation failed: {detail}")
        self.tool = tool
        self.detail = detail


# 1. Demand & Shortage Specialist Tools
DEMAND_SHORTAGE_TOOLS: frozenset[str] = frozenset(
    {
        "getConsumptionHistory",
        "calculateDailyConsumption",
        "calculateForecast",
        "calculateProjectedStockout",
        "getShortageThreshold",
    }
)

# 2. Redistribution Planning Specialist Tools
REDISTRIBUTION_TOOLS: frozenset[str] = frozenset(
    {
        "getTransferRequest",
        "getCandidateFacilities",
        "getFacilityLocation",
        "getFacilityInventory",
        "calculateDistance",
        "calculateTransferQuantity",
        "evaluateRedistributionFeasibility",
    }
)

# 3. Inventory Audit Specialist Tools
INVENTORY_AUDIT_TOOLS: frozenset[str] = frozenset(
    {
        "getInventory",
        "getBatchDetails",
        "getExpiringBatches",
        "getUsableReserve",
        "checkBatchEligibility",
        "auditFacilityStock",
        "getCatalogue",
    }
)

# 4. Procurement & Policy Validation Specialist Tools
PROCUREMENT_TOOLS: frozenset[str] = frozenset(
    {
        "getApprovedSuppliers",
        "getSupplierQuotes",
        "calculateSupplierScore",
        "verifyBudgetAuthorization",
        "draftPurchaseOrder",
        "validateProcurementPolicy",
    }
)

# 5. Cold-Chain Monitoring Specialist Tools
COLD_CHAIN_TOOLS: frozenset[str] = frozenset(
    {
        "calculate_mean_kinetic_temperature",
        "summarize_thermal_telemetry",
        "evaluate_thermal_excursion",
        "validate_temperature_series",
        "generate_cold_chain_evidence_report",
    }
)

# 6. Recall & Serialization Specialist Tools
RECALL_TOOLS: frozenset[str] = frozenset(
    {
        "analyze_recall_blast_radius",
        "formulate_reverse_logistics_manifest",
        "validate_gs1_gtin",
        "validate_gs1_batch_and_serial",
        "interpret_epcis_event",
    }
)

# 7. Epidemic & Surge Specialist Tools
EPIDEMIC_TOOLS: frozenset[str] = frozenset(
    {
        "project_epidemic_surge_demand",
        "formulate_surge_prepositioning_plan",
        "analyze_historical_demand",
    }
)

# 8. Supplier Risk & Dual-Sourcing Specialist Tools
SUPPLIER_RISK_TOOLS: frozenset[str] = frozenset(
    {
        "calculate_otif",
        "calculate_supplier_concentration",
        "analyze_dual_sourcing_split",
        "calculate_supplier_performance",
    }
)

# 9. Formulary Logistics Specialist Tools
FORMULARY_TOOLS: frozenset[str] = frozenset(
    {
        "lookup_generic_equivalents",
        "calculate_dosage_form_conversion",
        "get_atc_classification",
        "compare_formulation_logistics",
    }
)

# 10. Green Logistics & Sustainability Specialist Tools
SUSTAINABILITY_TOOLS: frozenset[str] = frozenset(
    {
        "calculate_transport_carbon_emissions",
        "optimize_route_milk_run",
        "calculate_freight_emissions_iso14083",
    }
)

# 11. Coordinator Orchestration Tools
COORDINATOR_TOOLS: frozenset[str] = frozenset(
    {
        "planExecution",
        "aggregateEvidence",
        "evaluatePolicy",
        "generateProposal",
        "verifyOutcome",
        "get_audit_stats",
        "getAuditStats",
        # Coordinator may arbitrate across specialist analytical tools
        "calculate_mean_kinetic_temperature",
        "evaluate_thermal_excursion",
        "analyze_recall_blast_radius",
        "formulate_reverse_logistics_manifest",
        "project_epidemic_surge_demand",
        "formulate_surge_prepositioning_plan",
        "calculate_otif",
        "calculate_supplier_concentration",
        "analyze_dual_sourcing_split",
        "lookup_generic_equivalents",
        "calculate_transport_carbon_emissions",
        "optimize_route_milk_run",
    }
)

AGENT_TOOL_ALLOW_LIST: dict[str, frozenset[str]] = {
    "demand_shortage": DEMAND_SHORTAGE_TOOLS,
    "redistribution_planning": REDISTRIBUTION_TOOLS,
    "inventory_audit": INVENTORY_AUDIT_TOOLS,
    "procurement_validation": PROCUREMENT_TOOLS,
    "cold_chain": COLD_CHAIN_TOOLS,
    "recall_containment": RECALL_TOOLS,
    "epidemic_foresight": EPIDEMIC_TOOLS,
    "supplier_risk": SUPPLIER_RISK_TOOLS,
    "formulary_logistics": FORMULARY_TOOLS,
    "sustainability": SUSTAINABILITY_TOOLS,
    "coordinator": COORDINATOR_TOOLS,
}


# Tools strictly prohibited from execution by supplier tenant users
SUPPLIER_PROHIBITED_TOOLS: frozenset[str] = frozenset(
    {
        "getInventory",
        "getBatchDetails",
        "getExpiringBatches",
        "getUsableReserve",
        "checkBatchEligibility",
        "auditFacilityStock",
        "getConsumptionHistory",
        "calculateDailyConsumption",
        "calculateForecast",
        "calculateProjectedStockout",
        "getShortageThreshold",
        "getTransferRequest",
        "getCandidateFacilities",
        "getFacilityLocation",
        "getFacilityInventory",
        "calculateDistance",
        "calculateTransferQuantity",
        "evaluateRedistributionFeasibility",
        "analyze_recall_blast_radius",
        "formulate_surge_prepositioning_plan",
    }
)


class ToolGuard:
    """Enforces least-privilege tool allow-lists and parameter validation outside the model."""

    def __init__(
        self,
        agent: str,
        allowed_tools: frozenset[str] | None = None,
        tenant_context: Mapping[str, Any] | None = None,
    ) -> None:
        self.agent = agent
        self.allowed_tools = (
            allowed_tools
            if allowed_tools is not None
            else AGENT_TOOL_ALLOW_LIST.get(agent, frozenset())
        )
        self.tenant_context = tenant_context

    def is_allowed(self, tool: str) -> bool:
        if self.tenant_context and not self.tenant_context.get("is_global"):
            if self.tenant_context.get("tenant_type") == "Supplier":
                if tool in SUPPLIER_PROHIBITED_TOOLS:
                    return False
        return tool in self.allowed_tools

    def enforce(self, tool: str) -> None:
        """Raise ToolNotAllowedError unless the tool is on the agent's allow-list."""
        if not self.is_allowed(tool):
            if (
                self.tenant_context
                and self.tenant_context.get("tenant_type") == "Supplier"
                and tool in SUPPLIER_PROHIBITED_TOOLS
            ):
                logger.warning(
                    "Tenant isolation violation: supplier tenant attempted internal tool: agent='%s', tool='%s'",
                    self.agent,
                    tool,
                )
                raise ToolNotAllowedError(
                    self.agent,
                    f"{tool} (Suppliers are strictly prohibited from accessing internal clinical/inventory data)",
                )
            logger.warning("Unauthorized tool invocation attempted: agent='%s', tool='%s'", self.agent, tool)
            raise ToolNotAllowedError(self.agent, tool)

    def validate_parameters(self, tool: str, params: Mapping[str, Any] | None) -> None:
        """Enforce physical bounds, realistic quantities, and typed parameters."""
        if params is None:
            return

        # Tenant parameter boundaries
        if self.tenant_context and not self.tenant_context.get("is_global"):
            tenant_type = self.tenant_context.get("tenant_type")
            if tenant_type == "Supplier":
                caller_supplier_id = self.tenant_context.get("supplier_id")
                if "supplier_id" in params and params["supplier_id"] is not None:
                    req_supp_id = str(params["supplier_id"]).lower()
                    if caller_supplier_id and req_supp_id != str(caller_supplier_id).lower():
                        raise ToolParameterError(
                            tool,
                            f"Cross-tenant access violation: supplier_id mismatch. Requested '{params['supplier_id']}', caller authorized '{caller_supplier_id}'.",
                        )
            elif tenant_type == "Hospital":
                allowed_facilities = {str(f).lower() for f in self.tenant_context.get("facility_scope", [])}
                if "facility_id" in params and params["facility_id"] is not None:
                    target_facility = str(params["facility_id"]).lower()
                    if tool in ("getInventory", "getBatchDetails", "getExpiringBatches", "auditFacilityStock", "getConsumptionHistory"):
                        if allowed_facilities and target_facility not in allowed_facilities:
                            raise ToolParameterError(
                                tool,
                                f"Cross-facility access violation: facility_id '{params['facility_id']}' is outside caller's authorized facilities.",
                            )

        # Quantity bounds enforcement (prevents negative, infinite, or absurd buffer overflow values)
        for qty_key in ["quantity", "proposed_quantity", "transfer_quantity", "procurement_quantity", "units"]:
            if qty_key in params and params[qty_key] is not None:
                val = params[qty_key]
                try:
                    num_val = float(val)
                except (ValueError, TypeError) as ex:
                    raise ToolParameterError(tool, f"Invalid numeric quantity for {qty_key}: {val}") from ex

                if num_val < 0:
                    raise ToolParameterError(tool, f"Quantity cannot be negative: {qty_key}={val}")
                if num_val > 10_000_000:
                    raise ToolParameterError(tool, f"Quantity exceeds maximum allowable single transaction: {qty_key}={val}")

        # Horizon bounds enforcement
        if "horizon_days" in params and params["horizon_days"] is not None:
            try:
                horizon = int(params["horizon_days"])
                if horizon <= 0 or horizon > 365:
                    raise ToolParameterError(tool, f"Forecast horizon must be between 1 and 365 days: {horizon}")
            except (ValueError, TypeError) as ex:
                raise ToolParameterError(tool, f"Invalid forecast horizon: {params['horizon_days']}") from ex

    def validate_capability(
        self,
        capability_id: str,
        is_write: bool = False,
        correlation_id: str | None = None,
    ) -> Any:
        """Enforces that capability is operational and respects read-only vs write boundaries."""
        from aserona_agents.registry import get_capability_registry
        registry = get_capability_registry()
        return registry.validate_capability_execution(
            capability_id=capability_id,
            is_write_operation=is_write,
            correlation_id=correlation_id,
        )
