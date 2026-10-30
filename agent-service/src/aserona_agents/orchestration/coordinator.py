from __future__ import annotations

import logging
from typing import Any
from uuid import uuid4

from aserona_agents.llm.provider import LLMProvider
from aserona_agents.orchestration.graph import CoordinatorWorkflow
from aserona_agents.orchestration.state import CoordinatorState
from aserona_agents.orchestration.ui_engine import UIEngine

logger = logging.getLogger(__name__)


class CoordinatorAgent:
    """The central Aserona Enterprise Multi-Agent Coordinator.
    
    Dynamically routes high-level operational objectives between:
    - Agent 1: Inventory Audit Specialist
    - Agent 2: Demand & Shortage Specialist
    - Agent 3: Stock Redistribution Specialist
    - Agent 4: Autonomous Procurement Specialist
    - Safety: Policy & Safety Gate Checkpoints
    
    Maintains durable task state, evidence provenance, multi-dimensional confidence,
    layered security screening, and verifiable operational fulfillment.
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
        }

        try:
            config = {"configurable": {"thread_id": assigned_task_id}}
            final_state = await self.app.ainvoke(initial_state, config=config)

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
            if not sub_agents:
                sub_agents = ["Coordinator Agent"]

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
