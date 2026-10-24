"""Tool allow-list and parameter boundary enforcement.

Implements Section 8.4 tool-boundary security:
- Strict allow-lists for all 5 specialist capabilities and coordinator.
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

# 5. Coordinator Orchestration Tools
COORDINATOR_TOOLS: frozenset[str] = frozenset(
    {
        "planExecution",
        "aggregateEvidence",
        "evaluatePolicy",
        "generateProposal",
        "verifyOutcome",
        "get_audit_stats",
        "getAuditStats",
    }
)

AGENT_TOOL_ALLOW_LIST: dict[str, frozenset[str]] = {
    "demand_shortage": DEMAND_SHORTAGE_TOOLS,
    "redistribution_planning": REDISTRIBUTION_TOOLS,
    "inventory_audit": INVENTORY_AUDIT_TOOLS,
    "procurement_validation": PROCUREMENT_TOOLS,
    "coordinator": COORDINATOR_TOOLS,
}


class ToolGuard:
    """Enforces least-privilege tool allow-lists and parameter validation outside the model."""

    def __init__(self, agent: str, allowed_tools: frozenset[str] | None = None) -> None:
        self.agent = agent
        self.allowed_tools = (
            allowed_tools
            if allowed_tools is not None
            else AGENT_TOOL_ALLOW_LIST.get(agent, frozenset())
        )

    def is_allowed(self, tool: str) -> bool:
        return tool in self.allowed_tools

    def enforce(self, tool: str) -> None:
        """Raise ToolNotAllowedError unless the tool is on the agent's allow-list."""
        if not self.is_allowed(tool):
            logger.warning("Unauthorized tool invocation attempted: agent='%s', tool='%s'", self.agent, tool)
            raise ToolNotAllowedError(self.agent, tool)

    def validate_parameters(self, tool: str, params: Mapping[str, Any] | None) -> None:
        """Enforce physical bounds, realistic quantities, and typed parameters."""
        if params is None:
            return

        # Quantity bounds enforcement (prevents negative, infinite, or absurd buffer overflow values)
        for qty_key in ["quantity", "proposed_quantity", "transfer_quantity", "procurement_quantity"]:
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

