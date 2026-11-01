# Aserona Enterprise Coordinator Agent: Architectural Gap Analysis

**Product:** Aserona  
**Tagline:** Essential supplies. Connected care.  
**Document:** Enterprise Coordinator Agent Gap Analysis & Transformation Plan  
**Date:** 2026-10-24  
**Author:** Principal AI Systems Architect & Senior Agentic-AI Engineer  

---

## 1. Executive Summary

Aserona is an enterprise healthcare supply coordination platform designed to ensure the right eligible medicine reaches authorized healthcare facilities in the correct quantity and condition, backed by accountable decisions and verifiable fulfillment evidence.

This gap analysis establishes the baseline architecture of the **Coordinator Agent** (Agent 5) and its interactions with the four specialist agents:
1. **Inventory Intelligence Agent** (Agent 1)
2. **Demand & Shortage Intelligence Agent** (Agent 2)
3. **Redistribution Intelligence Agent** (Agent 3)
4. **Procurement & Policy Validation Agent** (Agent 4)

---

## 2. Component-by-Component Gap Analysis

### 2.1 Operating Lifecycle & State Machine (Stages 1 - 12)

| Lifecycle Stage | Existing Capability | Gap / Unsafe Behavior | Target Implementation |
| :--- | :--- | :--- | :--- |
| **Stage 1: Context & Identity** | Accepts `facility_id`, `medicine_id`, top-level `parameters`. Regex extracts entities. | Does not model authenticated requester scope, tenant/org ID, or authorized facility list in durable task state. Inferred from prompt. | Create `CoordinatorTask` schema with `task_id`, `requester_id`, `organization_id`, and authoritative `authorized_facility_ids` derived from backend JWT/session context. |
| **Stage 2: Input & Security** | Basic regex in `InputGuard` for override & privileged action patterns. | Vulnerable to Unicode obfuscation (homoglyphs, invisible zero-width chars), indirect prompt injection in external docs, and lacks structured security status. | Layered defence: Unicode normalization (NFKC), separate scanning for untrusted external content (supplier emails, attached files), structured `SecurityStatus` enum. |
| **Stage 3: Intent & Risk** | Hardcoded intent classifier mapping to 8 intents. | No policy-driven risk matrix. High-risk operations (procurement commits, stock transfers) lack explicit risk grading. | Introduce `TaskRiskLevel` matrix (`LOW_READ_ONLY`, `MODERATE_ANALYTICAL`, `HIGH_TRANSFER_PROPOSAL`, `CRITICAL_PROCUREMENT_COMMITMENT`). |
| **Stage 4: Execution Planning** | String list `plan: list[str]`. | No typed dependency graph between steps; cannot distinguish parallel read-only audits from sequential write gates. | Implement `StructuredExecutionPlan` with typed `ExecutionPlanStep` (step ID, capability, dependencies, required evidence, risk, status). |
| **Stage 5: Dynamic Delegation** | Graph edges route conditionally. | Specialists receive full coordinator state; `ToolGuard` only registers 2 agents. | Least-privilege typed inputs/outputs for all 4 specialists. Update `ToolGuard` registry for all 5 agents with facility/argument validation. |
| **Stage 6: Evidence Aggregation** | Result dictionaries aggregated in markdown text. | No evidence provenance tracking, timestamp freshness checks, or cross-specialist contradiction detection. | Implement `EvidenceRecord` collection, data freshness assessment, and `ContradictionDetector` (e.g. stockout vs donor surplus conflict). |
| **Stage 7: Policy Validation** | Static rule evaluation in `_validate_policies`. | Lacks separation of duties validation and duplicate action protection in agent state. | Ground policy checks in authoritative backend rules (`AseronaDbContext`), checking reserves, batches, and permissions. |
| **Stage 8: Approval Checkpoint** | Sets `requires_approval: bool` and `approval_type`. | Proposal parameters are mutable; conversational "yes" could bypass approval if not strictly bound. | Implement immutable `ProposedAction` contract with `action_id`, `proposal_version`, `idempotency_key`, and parameter hash. |
| **Stage 9: Controlled Execution** | No direct LLM writes. Handled via backend endpoints. | Agent does not provide idempotency keys for retry safety. | Enforce idempotency keys and transactional boundaries across all consequential action proposals. |
| **Stage 10: Fulfilment Tracking** | WorkflowController tracks runs. | Does not distinguish between dispatch and verifiable receipt (e.g., driver arrival vs store acceptance). | Track explicit `OperationalFulfilmentStatus` separating `READY_FOR_DISPATCH`, `IN_TRANSIT`, `DELIVERED_PENDING_VERIFICATION`, and `COMPLETED_VERIFIED`. |
| **Stage 11: Outcome Verification** | Reports text recommendation. | No authoritative verification check against backend records. | Verify outcome against authoritative receipts, inventory adjustments, and PO records before marking task complete. |
| **Stage 12: Communication** | Returns markdown string `final_recommendation`. | Free text mixes facts, predictions, recommendations, and execution states. | Implement `FinalTaskOutcome` contract separating `summary`, `verified_facts`, `recommendations`, `confidence_assessment`, `policy_results`, and `next_steps`. |

---

### 2.2 Multi-Dimensional Confidence Framework

| Dimension | Current State | Target State |
| :--- | :--- | :--- |
| **Evidence Confidence** | Monolithic heuristic score (0.0 to 1.0) | Evaluated based on source reliability (authoritative DB vs unverified supplier claim). |
| **Data Quality** | Not explicitly scored | Scored based on record completeness, age/freshness, and consistency. |
| **Agent Reliability** | Assumed equal | Tracked per capability based on evaluated benchmarks. |
| **Cross-Agent Agreement** | Assumed independent | Measured for mutual support while discounting correlated models sharing the same data. |
| **Policy Validity** | Conflated with confidence score | Explicit deterministic state (`PASSED`, `FAILED`, `UNRESOLVED`), never probabilistic. |
| **Execution Status** | Conflated with recommendation | Explicit transaction state (`PENDING`, `APPROVED`, `EXECUTED`, `VERIFIED`). |

---

### 2.3 Layered Prompt-Injection Threat Model & Defence

1. **Direct User Injection**: Attempts to override instructions (`ignore previous instructions`, `you are now in developer mode`). Defended by normalized regex + semantic intent boundary.
2. **Indirect Document Injection**: Instructions embedded in supplier quotes, PDF uploads, or notes. Defended by parsing external content as pure data, never privileged instructions.
3. **Tool Parameter Manipulation**: Malicious arguments injected into tool calls. Defended by `ToolGuard` schema validation, allow-lists, and facility scope checks outside LLM.
4. **Approval Bypass Evasion**: Language designed to trick the agent into self-approving. Defended by backend-enforced approval gates and immutable proposal hashes.
5. **Unicode Obfuscation**: Homoglyphs, zero-width spaces, Cyrillic substitutions. Defended by NFKC normalization and invisible-character stripping.

---

## 3. Implementation Roadmap

1. **Contracts & Domain Models**: Create `coordinator_contracts.py` with Pydantic models for task, plan, evidence, confidence, and outcome.
2. **Layered Safety & Tool Guards**: Extend `input_guard.py` with Unicode normalization and indirect injection defense; extend `tool_guard.py` with full allow-lists for all agents.
3. **Confidence & Contradiction Engine**: Implement `confidence_engine.py` for multi-dimensional evidence scoring, freshness checking, and contradiction detection.
4. **Coordinator Graph Integration**: Refactor `graph.py` and `coordinator.py` to execute the full 12-stage operating lifecycle with durable state and dynamic delegation.
5. **API & UI Alignment**: Connect structured coordinator outcomes to `coordinator_routes.py` and ensure Web UI (`AgentChat.tsx`, `ExecutionDetails.tsx`, `SubAgentTelemetry.tsx`) renders the rich contracts.
6. **Testing & Verification**: Create `test_enterprise_coordinator.py` validating all 10 target workflow scenarios and run full repository test suite.
