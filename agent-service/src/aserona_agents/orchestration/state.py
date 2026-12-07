from __future__ import annotations

from typing import Any, List, Optional, TypedDict


class CoordinatorState(TypedDict, total=False):
    """Execution state machine contract for the Multi-Agent Coordinator.
    
    Implements durable orchestration state supporting:
    - Task identity, requester, and authoritative facility scope
    - Structured execution planning with step dependencies
    - Layered security status and prompt-injection screening flags
    - Multi-dimensional confidence assessment and evidence provenance
    - Consequential proposed action and human approval checkpoints
    - Operational fulfillment status and verified outcome records
    """

    # Stage 1: Context & Task Identity
    task_id: str
    requester_id: str | None
    organization_id: str | None
    authorized_facility_ids: list[str]
    objective: str
    facility_id: str | None
    medicine_id: str | None
    workflow_id: str | None
    workflow_type: str
    parameters: dict[str, Any]
    user_role: str  # FACILITY_MANAGER | STORE_OFFICER | SUPPLIER_OFFICER | ADMIN
    viewport_context: dict[str, Any] | None

    # Stage 2 & 3: Security & Intent Classification
    security_status: str
    security_flags: list[str]
    risk_level: str
    intent: str
    urgency_level: str  # ROUTINE | ELEVATED | CRITICAL
    response_mode: str  # URGENT_SHORTAGE | ROUTINE_OPERATIONAL | EXECUTIVE_ANALYTICAL
    language_detected: str  # en | si | ta | code-switched
    clarification_state: dict[str, Any] | None
    sub_tasks: list[dict[str, Any]] | None

    # Stage 4: Structured Execution Plan
    plan: list[str]
    structured_plan: dict[str, Any] | None
    current_step: int
    response_detail: str  # concise | standard | detailed
    execution_events: list[dict[str, Any]]

    # Stage 5: Specialist Agent Results
    inventory_data: dict[str, Any] | None
    shortage_analysis: dict[str, Any] | None
    redistribution_proposal: dict[str, Any] | None
    procurement_proposal: dict[str, Any] | None
    policy_validation: dict[str, Any] | None
    cold_chain_assessment: dict[str, Any] | None
    recall_containment_plan: dict[str, Any] | None
    formulary_recommendation: dict[str, Any] | None
    epidemic_foresight_brief: dict[str, Any] | None
    supplier_risk_evaluation: dict[str, Any] | None

    # Stage 6: Evidence & Confidence Aggregation
    evidence_records: list[dict[str, Any]]
    confidence_assessment: dict[str, Any] | None
    conflicts: list[str]

    # Stage 7 & 8: Governance, Approvals & Proposed Action
    requires_approval: bool
    approval_type: str | None
    approval_reason: str | None
    available_strategies: list[str] | None
    proposed_action: dict[str, Any] | None

    # Stage 9, 10 & 11: Operational Fulfilment & Verification
    fulfilment_status: str
    verified_facts: list[str]
    unresolved_exceptions: list[str]
    next_steps: list[str]

    # Stage 12: Communication & Final Output
    final_recommendation: str
    structured_ui: dict[str, Any] | None  # Phase 03: strongly-typed generative UI contract
    status: str  # SUCCESS, PARTIAL, FAILED
    task_result_status: str  # SUCCESS, PARTIAL_RESULT, NEEDS_CLARIFICATION, REJECTED_BY_VALIDATION, etc.
    selected_capabilities: list[str]
    correlation_id: str | None
    delegation_depth: int
    retry_count: int
    errors: list[str]

    # Package 06 Extensions
    eco_logistics_result: dict[str, Any] | None
    active_sub_tasks: list[dict[str, Any]]
    pareto_alternatives: list[dict[str, Any]] | None
    hard_constraint_violations: list[str]
    activity_stream: list[dict[str, Any]]
