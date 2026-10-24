"""Aserona Shared Request and Response Contracts.

Implements Section 5 shared API contracts for:
- Coordinator conversational requests (supporting correlation, session, params, locale)
- Structured coordinator responses (with typed TaskResultStatus, safe facts, provenance, proposals)
"""

from __future__ import annotations

from datetime import datetime, timezone
from enum import Enum
from typing import Any, Dict, List, Optional
from uuid import uuid4
from pydantic import BaseModel, Field, ConfigDict

from aserona_agents.models.coordinator_contracts import (
    ConfidenceAssessment,
    EvidenceRecord,
    ProposedAction,
)
from aserona_agents.models.error_models import AseronaError


class TaskResultStatus(str, Enum):
    """Semantic status of an agent or coordinator task, distinct from HTTP status."""
    SUCCESS = "SUCCESS"
    PARTIAL_RESULT = "PARTIAL_RESULT"
    NEEDS_CLARIFICATION = "NEEDS_CLARIFICATION"
    UNSUPPORTED_REQUEST = "UNSUPPORTED_REQUEST"
    REJECTED_BY_VALIDATION = "REJECTED_BY_VALIDATION"
    UNAUTHORIZED = "UNAUTHORIZED"
    DATA_UNAVAILABLE = "DATA_UNAVAILABLE"
    DEPENDENCY_UNAVAILABLE = "DEPENDENCY_UNAVAILABLE"
    EXECUTION_FAILED = "EXECUTION_FAILED"


class CoordinatorRequest(BaseModel):
    """Unified request model for conversational and batch coordinator invocations."""
    model_config = ConfigDict(populate_by_name=True)

    request_id: str = Field(default_factory=lambda: f"req-{uuid4().hex[:8]}")
    message: str = Field(..., description="User message or operational objective")
    conversation_id: Optional[str] = Field(None, description="Session or thread identifier")
    facility_id: Optional[str] = Field(None, description="Authoritative facility scope")
    medicine_id: Optional[str] = Field(None, description="Medicine scope")
    parent_task_id: Optional[str] = Field(None, description="Correlating task or workflow run ID")
    parameters: Dict[str, Any] = Field(default_factory=dict, description="Structured parameters")
    locale: str = Field(default="en-US", description="Language preference")


class CoordinatorResponse(BaseModel):
    """Standardized response contract returned to callers across web, mobile, and API."""
    model_config = ConfigDict(populate_by_name=True)

    request_id: str
    conversation_id: Optional[str] = None
    task_id: str
    interpreted_intent: Optional[str] = None
    result_status: TaskResultStatus = TaskResultStatus.SUCCESS
    message: str = Field(..., description="User-facing response or executive recommendation")
    structured_data: Dict[str, Any] = Field(default_factory=dict, description="Typed analytical or operational data")
    provenance: List[EvidenceRecord] = Field(default_factory=list, description="Grounding evidence records")
    reason_code: Optional[str] = None
    suggested_follow_ups: List[str] = Field(default_factory=list)
    requires_clarification: bool = False
    requires_approval: bool = False
    approval_type: Optional[str] = None
    approval_reason: Optional[str] = None
    proposed_action: Optional[ProposedAction] = None
    confidence_assessment: Optional[ConfidenceAssessment] = None
    unresolved_exceptions: List[str] = Field(default_factory=list)
    verified_facts: List[str] = Field(default_factory=list)
    error: Optional[AseronaError] = None
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
