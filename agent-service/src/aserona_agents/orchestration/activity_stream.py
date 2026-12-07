"""Dynamic Activity Stream & Observable Execution Telemetry for Aserona Multi-Agent Swarm.

Provides real-time activity tracking across coordinator and specialist sub-agents:
- Meaningful operational event states (excursion analysis, batch traceability, demand scenarios, etc.)
- Strict privacy: NEVER records or streams private chain-of-thought or internal model monologue
- Structured evidence references and progress telemetry
"""

from __future__ import annotations

import time
from enum import Enum
from typing import Any, Dict, List, Optional
from uuid import uuid4
from pydantic import BaseModel, ConfigDict, Field


class ActivityEventType(str, Enum):
    """Categorization of observable agent activities."""
    AGENT_STARTED = "AGENT_STARTED"
    TOOL_INVOKED = "TOOL_INVOKED"
    TOOL_COMPLETED = "TOOL_COMPLETED"
    EVIDENCE_RECORDED = "EVIDENCE_RECORDED"
    CONSTRAINT_CHECKED = "CONSTRAINT_CHECKED"
    CONFLICT_DETECTED = "CONFLICT_DETECTED"
    PARETO_EVALUATED = "PARETO_EVALUATED"
    APPROVAL_REQUESTED = "APPROVAL_REQUESTED"
    AGENT_COMPLETED = "AGENT_COMPLETED"
    ORCHESTRATION_COMPLETE = "ORCHESTRATION_COMPLETE"


class ActivityEvent(BaseModel):
    """Single observable execution telemetry event."""
    model_config = ConfigDict(populate_by_name=True)

    event_id: str = Field(default_factory=lambda: uuid4().hex[:12], description="Unique event identifier")
    event_type: ActivityEventType = Field(..., description="Type of operational event")
    agent_name: str = Field(..., description="Specialist agent or coordinator emitting event")
    sub_task_id: Optional[str] = Field(None, description="Associated DAG sub-task identifier")
    status: str = Field(default="RUNNING", description="RUNNING | COMPLETED | FAILED | BLOCKED")
    message: str = Field(..., description="Public, observable description of operational activity (no CoT)")
    tool_summary: Optional[str] = Field(None, description="Summary of backend API tool or math skill invoked")
    evidence_refs: List[str] = Field(
        default_factory=list,
        description="Pointers to verified facts, lots, or API audit records",
    )
    progress_pct: int = Field(default=0, ge=0, le=100, description="Overall task completion percentage")
    timestamp_utc: float = Field(default_factory=time.time, description="Unix timestamp in seconds")


class ActivityStreamManager:
    """In-memory event buffer and telemetry broadcaster for multi-agent workflows."""

    def __init__(self) -> None:
        self._events: List[ActivityEvent] = []

    def record(self, event: ActivityEvent) -> None:
        """Appends an event to the chronological activity buffer."""
        self._events.append(event)

    def get_events(self) -> List[ActivityEvent]:
        """Returns the full chronological activity stream."""
        return list(self._events)

    def get_latest(self, n: int = 5) -> List[ActivityEvent]:
        """Returns the N most recent activity events."""
        return self._events[-n:]

    def to_serializable(self) -> List[Dict[str, Any]]:
        """Converts events to dictionaries suitable for JSON and SSE streaming."""
        return [event.model_dump() for event in self._events]

    # Factory methods for clean, standardized event emissions
    def agent_started(
        self,
        agent_name: str,
        sub_task_id: Optional[str] = None,
        objective: str = "",
        progress_pct: int = 10,
    ) -> ActivityEvent:
        event = ActivityEvent(
            event_type=ActivityEventType.AGENT_STARTED,
            agent_name=agent_name,
            sub_task_id=sub_task_id,
            status="RUNNING",
            message=f"{agent_name} initiated: {objective or 'evaluating assigned sub-task'}",
            progress_pct=progress_pct,
        )
        self.record(event)
        return event

    def tool_invoked(
        self,
        agent_name: str,
        tool_name: str,
        summary: str,
        sub_task_id: Optional[str] = None,
        progress_pct: int = 30,
    ) -> ActivityEvent:
        event = ActivityEvent(
            event_type=ActivityEventType.TOOL_INVOKED,
            agent_name=agent_name,
            sub_task_id=sub_task_id,
            status="RUNNING",
            message=f"Executing {tool_name}: {summary}",
            tool_summary=f"{tool_name} ({summary})",
            progress_pct=progress_pct,
        )
        self.record(event)
        return event

    def evidence_recorded(
        self,
        agent_name: str,
        ref_id: str,
        description: str,
        sub_task_id: Optional[str] = None,
        progress_pct: int = 50,
    ) -> ActivityEvent:
        event = ActivityEvent(
            event_type=ActivityEventType.EVIDENCE_RECORDED,
            agent_name=agent_name,
            sub_task_id=sub_task_id,
            status="RUNNING",
            message=f"Verified grounded evidence: {description}",
            evidence_refs=[ref_id],
            progress_pct=progress_pct,
        )
        self.record(event)
        return event

    def constraint_checked(
        self,
        agent_name: str,
        constraint_type: str,
        passed: bool,
        note: str,
        sub_task_id: Optional[str] = None,
        progress_pct: int = 60,
    ) -> ActivityEvent:
        status_label = "PASSED" if passed else "VIOLATED"
        event = ActivityEvent(
            event_type=ActivityEventType.CONSTRAINT_CHECKED,
            agent_name=agent_name,
            sub_task_id=sub_task_id,
            status=status_label,
            message=f"Hard constraint {constraint_type} {status_label}: {note}",
            progress_pct=progress_pct,
        )
        self.record(event)
        return event

    def pareto_evaluated(
        self,
        n_feasible: int,
        n_excluded: int,
        top_recommendation: str,
        progress_pct: int = 80,
    ) -> ActivityEvent:
        event = ActivityEvent(
            event_type=ActivityEventType.PARETO_EVALUATED,
            agent_name="ParetoOptimizationEngine",
            status="COMPLETED",
            message=(
                f"Pareto frontier computed across trade-off dimensions: {n_feasible} feasible, "
                f"{n_excluded} excluded by hard constraints. Top strategy: {top_recommendation}"
            ),
            progress_pct=progress_pct,
        )
        self.record(event)
        return event

    def approval_requested(
        self,
        approval_type: str,
        reason: str,
        agent_name: str = "CoordinatorAgent",
        progress_pct: int = 90,
    ) -> ActivityEvent:
        event = ActivityEvent(
            event_type=ActivityEventType.APPROVAL_REQUESTED,
            agent_name=agent_name,
            status="AWAITING_APPROVAL",
            message=f"Human approval required ({approval_type}): {reason}",
            progress_pct=progress_pct,
        )
        self.record(event)
        return event

    def agent_completed(
        self,
        agent_name: str,
        outcome_summary: str,
        sub_task_id: Optional[str] = None,
        progress_pct: int = 75,
    ) -> ActivityEvent:
        event = ActivityEvent(
            event_type=ActivityEventType.AGENT_COMPLETED,
            agent_name=agent_name,
            sub_task_id=sub_task_id,
            status="COMPLETED",
            message=f"{agent_name} completed successfully: {outcome_summary}",
            progress_pct=progress_pct,
        )
        self.record(event)
        return event

    def orchestration_complete(
        self,
        task_id: str,
        final_summary: str,
    ) -> ActivityEvent:
        event = ActivityEvent(
            event_type=ActivityEventType.ORCHESTRATION_COMPLETE,
            agent_name="CoordinatorAgent",
            status="COMPLETED",
            message=f"Orchestration task {task_id} completed: {final_summary}",
            progress_pct=100,
        )
        self.record(event)
        return event

