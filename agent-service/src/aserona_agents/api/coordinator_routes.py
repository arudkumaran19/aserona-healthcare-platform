from __future__ import annotations

import logging
from typing import Any

import json
from fastapi import APIRouter, Header, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from aserona_agents.config import get_settings
from aserona_agents.orchestration.coordinator import CoordinatorAgent
from aserona_agents.registry import get_capability_registry
from aserona_agents.models.error_models import CapabilityNotFoundError
from aserona_agents.safety.rbac import (
    COORDINATOR_ALLOWED_ROLES,
    AccessDenied,
    require_role,
)

logger = logging.getLogger(__name__)

coordinator_router = APIRouter(prefix="/api/coordinator", tags=["coordinator"])


@coordinator_router.get("/capabilities")
async def list_capabilities(
    operational_only: bool = False,
    intent: str | None = None,
) -> dict[str, Any]:
    """Expose registered orchestrator capabilities for dynamic discovery."""
    registry = get_capability_registry()
    if intent:
        capabilities = registry.list_by_intent(intent)
    elif operational_only:
        capabilities = registry.list_operational()
    else:
        capabilities = registry.list_all()

    return {
        "total": len(capabilities),
        "capabilities": [c.model_dump() for c in capabilities],
    }


@coordinator_router.get("/capabilities/{capability_id}")
async def get_capability_details(capability_id: str) -> dict[str, Any]:
    """Retrieve metadata and schema for a specific capability."""
    registry = get_capability_registry()
    try:
        cap = registry.get(capability_id)
        return cap.model_dump()
    except CapabilityNotFoundError:
        raise HTTPException(status_code=404, detail=f"Capability '{capability_id}' not found.")



def _check_internal_token(x_internal_token: str | None) -> bool:
    """Validate internal service token when configured."""
    cfg = get_settings()
    expected_token = cfg.internal_service_token
    if expected_token:
        if x_internal_token != expected_token:
            raise HTTPException(status_code=403, detail="Forbidden: invalid internal token")
        return True
    return False


def _extract_user_token(x_user_token: str | None, authorization: str | None) -> str | None:
    if x_user_token and x_user_token.strip():
        return x_user_token.strip()
    if authorization and authorization.lower().startswith("bearer "):
        return authorization[7:].strip()
    return None


def _authorise(user_token: str | None, has_valid_internal_token: bool = False) -> None:
    """Enforce RBAC before the Coordinator retrieves data or delegates to any agent."""
    if has_valid_internal_token and not user_token:
        # Verified internal backend service call
        return
    try:
        require_role(user_token, COORDINATOR_ALLOWED_ROLES, "the Aserona AI Coordinator")
    except AccessDenied as error:
        raise HTTPException(status_code=error.status, detail=error.message) from error


class CoordinatorRunRequest(BaseModel):
    objective: str
    facility_id: str | None = None
    medicine_id: str | None = None
    workflow_id: str | None = None
    workflow_type: str = "ShortageResolution"
    parameters: dict[str, Any] | None = None
    viewport_context: dict[str, Any] | None = None


class CoordinatorChatRequest(BaseModel):
    message: str
    facility_id: str | None = None
    context: dict[str, Any] | None = None
    viewport_context: dict[str, Any] | None = None


@coordinator_router.post("/run")
async def run_coordinator(
    request: CoordinatorRunRequest,
    x_internal_token: str | None = Header(None),
    x_user_token: str | None = Header(None),
    authorization: str | None = Header(None),
) -> dict[str, Any]:
    valid_internal = _check_internal_token(x_internal_token)
    user_token = _extract_user_token(x_user_token, authorization)
    _authorise(user_token, has_valid_internal_token=valid_internal)

    params = dict(request.parameters or {})
    if request.viewport_context:
        params["viewport_context"] = request.viewport_context

    agent = CoordinatorAgent()
    return await agent.run(
        objective=request.objective,
        facility_id=request.facility_id,
        medicine_id=request.medicine_id,
        workflow_type=request.workflow_type,
        parameters=params,
    )


@coordinator_router.post("/chat")
async def chat_coordinator(
    request: CoordinatorChatRequest,
    x_internal_token: str | None = Header(None),
    x_user_token: str | None = Header(None),
    authorization: str | None = Header(None),
) -> dict[str, Any]:
    valid_internal = _check_internal_token(x_internal_token)
    user_token = _extract_user_token(x_user_token, authorization)
    # Conversational chat requires an authenticated user token
    _authorise(user_token, has_valid_internal_token=False)

    chat_params = dict(request.context or {})
    if request.viewport_context:
        chat_params["viewport_context"] = request.viewport_context

    agent = CoordinatorAgent()
    result = await agent.run(
        objective=request.message,
        facility_id=request.facility_id,
        parameters=chat_params,
    )
    return {
        "reply": result.get("final_recommendation", ""),
        "structured_ui": result.get("structured_ui"),
        "plan": result.get("plan", []),
        "requires_approval": result.get("requires_approval", False),
        "approval_type": result.get("approval_type"),
        "approval_reason": result.get("approval_reason"),
        "available_strategies": result.get("available_strategies"),
        "redistribution_proposal": result.get("redistribution_proposal"),
        "procurement_proposal": result.get("procurement_proposal"),
        "policy_validation": result.get("policy_validation"),
        "status": result.get("status", "SUCCESS"),
        # Enterprise contracts
        "task_id": result.get("task_id"),
        "confidence_assessment": result.get("confidence_assessment"),
        "evidence_records": result.get("evidence_records", []),
        "proposed_action": result.get("proposed_action"),
        "fulfilment_status": result.get("fulfilment_status"),
        "verified_facts": result.get("verified_facts", []),
        "conflicts": result.get("conflicts", []),
        "unresolved_exceptions": result.get("unresolved_exceptions", []),
        "next_steps": result.get("next_steps", []),
        "risk_level": result.get("risk_level"),
        "security_status": result.get("security_status"),
        "urgency_level": result.get("urgency_level", "ROUTINE"),
        "response_mode": result.get("response_mode", "ROUTINE_OPERATIONAL"),
        "language_detected": result.get("language_detected", "en"),
        "clarification_state": result.get("clarification_state"),
        "sub_tasks": result.get("sub_tasks"),
        "cold_chain_assessment": result.get("cold_chain_assessment"),
        "recall_containment_plan": result.get("recall_containment_plan"),
        "formulary_recommendation": result.get("formulary_recommendation"),
        "epidemic_foresight_brief": result.get("epidemic_foresight_brief"),
        "supplier_risk_evaluation": result.get("supplier_risk_evaluation"),
    }


@coordinator_router.get("/tasks/{task_id}/checkpoint")
async def get_task_checkpoint(
    task_id: str,
    authorization: str | None = Header(None),
    x_user_token: str | None = Header(None),
    x_internal_token: str | None = Header(None),
) -> dict[str, Any]:
    valid_internal = _check_internal_token(x_internal_token)
    user_token = _extract_user_token(x_user_token, authorization)
    _authorise(user_token, has_valid_internal_token=valid_internal)

    agent = CoordinatorAgent()
    state = await agent.get_task_checkpoint(task_id)
    if not state:
        raise HTTPException(status_code=404, detail=f"No active checkpoint found for task '{task_id}'.")
    return {"task_id": task_id, "state": state}


@coordinator_router.post("/tasks/{task_id}/resume")
async def resume_task_execution(
    task_id: str,
    request: dict[str, Any] | None = None,
    authorization: str | None = Header(None),
    x_user_token: str | None = Header(None),
    x_internal_token: str | None = Header(None),
) -> dict[str, Any]:
    valid_internal = _check_internal_token(x_internal_token)
    user_token = _extract_user_token(x_user_token, authorization)
    _authorise(user_token, has_valid_internal_token=valid_internal)

    agent = CoordinatorAgent()
    result = await agent.resume_task(task_id, request or {})
    return {"task_id": task_id, "status": "RESUMED", "state": result}




@coordinator_router.post("/stream")
async def stream_coordinator(
    request: CoordinatorRunRequest,
    x_internal_token: str | None = Header(None),
    x_user_token: str | None = Header(None),
    authorization: str | None = Header(None),
) -> StreamingResponse:
    """Streams living cognitive states and final execution directive over Server-Sent Events (SSE)."""
    valid_internal = _check_internal_token(x_internal_token)
    user_token = _extract_user_token(x_user_token, authorization)
    _authorise(user_token, has_valid_internal_token=valid_internal)

    params = dict(request.parameters or {})
    if request.viewport_context:
        params["viewport_context"] = request.viewport_context

    agent = CoordinatorAgent()

    async def event_generator():
        async for item in agent.run_stream(
            objective=request.objective,
            facility_id=request.facility_id,
            medicine_id=request.medicine_id,
            workflow_type=request.workflow_type,
            parameters=params,
        ):
            event_name = item.get("event", "message")
            data_str = json.dumps(item, default=str)
            yield f"event: {event_name}\ndata: {data_str}\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@coordinator_router.get("/health")
def coordinator_health() -> dict[str, str]:
    return {"status": "ok", "service": "CoordinatorAgent"}

