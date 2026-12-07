"""Typed Task and Sub-Task Orchestration Contract for Aserona Multi-Agent Coordinator.

Defines schemas for:
- Task execution statuses and operational priority tiers
- Tenant and authorization context for zero-trust boundary validation
- Strongly-typed SubTask DAG nodes with dependencies and capability mapping
- OrchestratorTask lifecycle records tracking parallel and sequential execution
"""

from __future__ import annotations

import time
from enum import Enum
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field


class TaskExecutionStatus(str, Enum):
    """Lifecycle execution status of an orchestration task or sub-task."""
    PENDING = "PENDING"
    IN_PROGRESS = "IN_PROGRESS"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"
    AWAITING_APPROVAL = "AWAITING_APPROVAL"
    CANCELLED = "CANCELLED"
    TIMED_OUT = "TIMED_OUT"


class TaskPriority(str, Enum):
    """Clinical and operational priority tiers."""
    ROUTINE = "ROUTINE"
    ELEVATED = "ELEVATED"
    CRITICAL = "CRITICAL"
    EMERGENCY = "EMERGENCY"


class AuthorizationContext(BaseModel):
    """Security and RBAC context evaluated before executing tasks."""
    model_config = ConfigDict(populate_by_name=True)

    requester_id: str = Field(..., description="Authenticated user ID")
    user_role: str = Field(..., description="StoreOfficer, FacilityManager, SupplierOfficer, Admin")
    organization_id: Optional[str] = Field(None, description="Owning healthcare provider / ministry org")
    authorized_facility_ids: List[str] = Field(
        default_factory=list,
        description="List of facility IDs within caller's data access boundary",
    )
    tenant_id: str = Field(default="GLOBAL", description="Tenant boundary ID")


class SubTask(BaseModel):
    """A granular, bounded sub-task delegated to a specialist agent within the orchestration DAG."""
    model_config = ConfigDict(populate_by_name=True)

    sub_task_id: str = Field(..., description="Unique sub-task identifier")
    parent_task_id: str = Field(..., description="ID of parent orchestrator task")
    tenant_context: str = Field(default="GLOBAL", description="Tenant isolation boundary")
    auth_context: Optional[AuthorizationContext] = Field(None, description="Caller authorization context")
    objective: str = Field(..., description="Specific objective for this sub-task")
    required_capability: str = Field(..., description="Capability ID required from the registry")
    input_refs: Dict[str, Any] = Field(default_factory=dict, description="Input parameters and entity bindings")
    constraints: Dict[str, Any] = Field(default_factory=dict, description="Operational or clinical constraints")
    deadline_seconds: Optional[float] = Field(None, description="Execution timeout deadline in seconds")
    dependencies: List[str] = Field(
        default_factory=list,
        description="IDs of prerequisite sub-tasks that must complete before this one starts",
    )
    execution_status: TaskExecutionStatus = Field(
        default=TaskExecutionStatus.PENDING,
        description="Current execution state",
    )
    assigned_agent: str = Field(..., description="Name of the specialist agent executing this sub-task")
    output_ref: Optional[Dict[str, Any]] = Field(None, description="Validated specialist result payload")
    error_info: Optional[str] = Field(None, description="Error message if execution failed")
    started_at_utc: Optional[float] = Field(None, description="Timestamp when execution began")
    completed_at_utc: Optional[float] = Field(None, description="Timestamp when execution concluded")
    priority: TaskPriority = Field(default=TaskPriority.ROUTINE, description="Task urgency tier")
    is_read_only: bool = Field(default=True, description="True if no state mutations or proposals are made")

    def to_dict(self) -> Dict[str, Any]:
        """Provides backward compatibility with legacy dict serialization."""
        return self.model_dump()


class OrchestratorTask(BaseModel):
    """Authoritative root workflow task tracking cross-specialist coordination."""
    model_config = ConfigDict(populate_by_name=True)

    task_id: str = Field(..., description="Globally unique orchestration task ID")
    correlation_id: str = Field(..., description="Distributed tracing correlation ID")
    tenant_id: str = Field(default="GLOBAL", description="Tenant boundary identifier")
    auth_context: AuthorizationContext = Field(..., description="Caller identity and RBAC authorization")
    objective: str = Field(..., description="High-level operational objective")
    workflow_type: str = Field(default="ShortageResolution", description="Orchestration category")
    sub_tasks: List[SubTask] = Field(default_factory=list, description="Decomposed sub-task execution plan")
    overall_status: TaskExecutionStatus = Field(
        default=TaskExecutionStatus.PENDING,
        description="Global workflow state",
    )
    created_at_utc: float = Field(default_factory=time.time)
    completed_at_utc: Optional[float] = Field(None)
    final_outcome_summary: Optional[str] = Field(None, description="Executive consolidation of results")
    requires_human_approval: bool = Field(
        default=False,
        description="Whether proposed action requires pharmacist or manager sign-off",
    )
    approval_granted: Optional[bool] = Field(None, description="True if approved, False if rejected")
    errors: List[str] = Field(default_factory=list, description="Aggregated error messages across execution")


def resolve_subtask_execution_order(sub_tasks: List[SubTask]) -> List[List[SubTask]]:
    """Resolves DAG dependencies and returns batches of subtasks for execution.

    Subtasks within the same batch have all dependencies satisfied and can be run in parallel.
    Detects circular dependencies and raises ValueError if cycles are present.
    """
    if not sub_tasks:
        return []

    task_map = {t.sub_task_id: t for t in sub_tasks}
    in_degrees = {t.sub_task_id: 0 for t in sub_tasks}
    adjacency: Dict[str, List[str]] = {t.sub_task_id: [] for t in sub_tasks}

    for t in sub_tasks:
        for dep in t.dependencies:
            if dep in task_map:
                adjacency[dep].append(t.sub_task_id)
                in_degrees[t.sub_task_id] += 1

    batches: List[List[SubTask]] = []
    processed_count = 0

    current_batch_ids = [tid for tid, deg in in_degrees.items() if deg == 0]

    while current_batch_ids:
        current_batch_ids.sort()
        batch_tasks = [task_map[tid] for tid in current_batch_ids]
        batches.append(batch_tasks)
        processed_count += len(current_batch_ids)

        next_batch_ids = []
        for tid in current_batch_ids:
            for neighbor in adjacency[tid]:
                in_degrees[neighbor] -= 1
                if in_degrees[neighbor] == 0:
                    next_batch_ids.append(neighbor)

        current_batch_ids = next_batch_ids

    if processed_count != len(sub_tasks):
        unprocessed = [tid for tid, deg in in_degrees.items() if deg > 0]
        raise ValueError(f"Cyclic dependency detected in task DAG among: {unprocessed}")

    return batches

