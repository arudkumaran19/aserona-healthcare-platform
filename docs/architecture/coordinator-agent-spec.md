# Aserona Enterprise Coordinator Agent Specification

**Product:** Aserona  
**Tagline:** Essential supplies. Connected care.  
**Component:** Agent 5  -  Enterprise Coordinator Agent  
**Version:** 1.0.0 (Enterprise Specification)  
**Date:** October 2026  

---

## 1. Executive Summary & Domain Objective

The **Aserona Enterprise Coordinator Agent** is the central operational orchestrator of the Aserona Healthcare Supply Coordination Platform. Its primary business objective is:

> **Get the right eligible medicine, in the right quantity and condition, to the right authorized healthcare facility at the right time, with accountable decisions and verifiable fulfilment evidence.**

### Non-Clinical Boundary
Aserona strictly coordinates pharmaceutical supply operations, not clinical treatments.
- **Prohibited Actions:** The Coordinator cannot diagnose patients, prescribe medications, alter dosages, or recommend clinical drug substitutions.
- **Epistemic Boundaries:** The Coordinator cannot invent regulatory approval, organizational authority, supplier eligibility, physical stock availability, delivery completion, or financial budget authorization.
- **Truth Separation:** Explicit distinctions are maintained between established facts (from authoritative PostgreSQL/EF Core records), predictions/estimates, recommendations, pending approvals, authorized actions, executed operations, and verified outcomes.

---

## 2. Target Agent Architecture

Aserona uses an orchestrator-specialist topology with one central Coordinator and four domain specialists:

```mermaid
graph TD
    User["Authorized User / Web & Mobile Client"] --> Coordinator["Agent 5: Enterprise Coordinator Agent"]
    Coordinator --> S1["Agent 1: Inventory Intelligence Agent"]
    Coordinator --> S2["Agent 2: Demand & Shortage Intelligence Agent"]
    Coordinator --> S3["Agent 3: Redistribution Intelligence Agent"]
    Coordinator --> S4["Agent 4: Procurement & Policy Validation Agent"]
    
    Coordinator --> TG["Safety & ToolGuard (Least Privilege)"]
    TG --> Backend["ASP.NET Core REST API & PostgreSQL DB"]
    Backend --> AuthRecords[("Authoritative Inventory, Transfers, POs & Audits")]
```

### Specialist Responsibilities
1. **Agent 1: Inventory Intelligence Agent**:
   - Assesses stock quantity and batch provenance (`getInventory`, `getBatchDetails`, `getExpiringBatches`, `getUsableReserve`).
   - Identifies quarantine, recall, and reservation status.
   - Distinguishes recorded inventory from usable, verified stock.
2. **Agent 2: Demand & Shortage Intelligence Agent**:
   - Analyzes historical consumption trends (`getConsumptionHistory`, `calculateDailyConsumption`).
   - Forecasts stockout horizons and safety buffer breach dates (`calculateForecast`, `calculateProjectedStockout`, `getShortageThreshold`).
   - Exposes prediction limitations when consumption data is missing or noisy.
3. **Agent 3: Redistribution Intelligence Agent**:
   - Discovers candidate source facilities within authorized networks (`getCandidateFacilities`, `getFacilityInventory`, `calculateDistance`).
   - Calculates safe transfer quantities respecting source reserve thresholds (`calculateTransferQuantity`).
   - Ranks feasible alternatives with transfer trade-offs.
4. **Agent 4: Procurement & Policy Validation Agent**:
   - Evaluates procurement feasibility when redistribution is infeasible (`getApprovedSuppliers`, `getSupplierQuotes`).
   - Validates purchase orders against budget authority and approved supplier lists (`verifyBudgetAuthorization`, `draftPurchaseOrder`).

---

## 3. Coordinator Operating Lifecycle (12 Stages)

The Coordinator enforces an explicit 12-stage operational state machine:

1. **Stage 1: Context & Identity Establishment**:
   - Authenticates caller identity, organization ID, and facility memberships via trusted JWT claims and backend session state.
   - Generates durable `task_id` (`task_<uuid>`) and correlates telemetry via `correlation_id`.
   - Never infers permissions from user-provided prompt strings.
2. **Stage 2: Layered Security & Input Screening**:
   - Applies Unicode NFKC normalization, removes zero-width/invisible characters, and canonicalizes homoglyphs.
   - Scans user input and external supplier documents for direct and indirect prompt-injection constructs.
   - Enforces fail-closed blocking if high-risk manipulation is detected.
3. **Stage 3: Intent & Risk Classification**:
   - Maps operational requests to strictly typed `OperationalIntent` enums (`InventoryLookup`, `ShortageInvestigation`, `RedistributionPlanning`, `ProcurementValidation`, `DeliveryTracking`, `AccessDenied`).
   - Assigns a policy-driven `TaskRiskLevel` (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`).
4. **Stage 4: Dependency-Aware Execution Planning**:
   - Synthesizes a structured `StructuredExecutionPlan` containing task goals, scope, and sequential/parallel steps.
   - Executes only required analytical branches (e.g. Inventory lookup never triggers Procurement).
5. **Stage 5: Dynamic Specialist Delegation**:
   - Invokes specialists via typed request schemas (`SpecialistInvocation`).
   - Enforces bounded timeouts, retries, and least-privilege tool allowlists outside the LLM.
6. **Stage 6: Evidence Aggregation & Contradiction Detection**:
   - Aggregates claims into structured `EvidenceRecord` entities with provenance timestamps and source types.
   - Automatically cross-checks claims to flag contradictions (e.g., recorded vs counted stock discrepancies).
7. **Stage 7: Deterministic Business-Policy Validation**:
   - Enforces backend business rules (batch eligibility, non-negative stock, source reserve preservation, dual-control segregation of duties).
   - The LLM can never override a failed policy check.
8. **Stage 8: Human Approval Checkpoints**:
   - High-impact and consequential actions (such as stock reservations, dispatch approvals, PO creation) generate an immutable `ProposedAction`.
   - Pauses execution and transitions `approval_status` to `PENDING_APPROVAL`. Conversational "yes" is rejected without signed credentials.
9. **Stage 9: Controlled Tool Execution**:
   - Executes write operations strictly through backend API endpoints using client-generated idempotency keys (`idem_<uuid>`).
   - Employs database row locking (`FOR UPDATE`) and transaction boundaries to eliminate race conditions.
10. **Stage 10: Operational Fulfilment Tracking**:
    - Distinguishes 14 distinct fulfilment states: `PROPOSED`, `AWAITING_APPROVAL`, `APPROVED`, `RESERVED`, `PICKING`, `READY_FOR_DISPATCH`, `ASSIGNED_TO_TRANSPORTER`, `COLLECTED`, `IN_TRANSIT`, `DELIVERED_PENDING_VERIFICATION`, `PARTIALLY_RECEIVED`, `REJECTED`, `COMPLETED_VERIFIED`, `FAILED_CANCELLED`.
    - Explicit rule: Dispatch is not proof of receipt.
11. **Stage 11: Outcome Verification**:
    - Reassesses inventory levels and destination delivery confirmation receipts to verify whether the underlying shortage was resolved.
12. **Stage 12: Structured Communication**:
    - Formats user-facing output with verified facts, analytical recommendations, confidence bands, required approvals, and transparent next steps.

---

## 4. Multi-Dimensional Confidence & Evidence Framework

Confidence is never represented as a single ungrounded number. The `ConfidenceAssessment` model separates six distinct dimensions:

$$\text{Overall Confidence} = 0.35 \times C_{\text{evid}} + 0.25 \times Q_{\text{data}} + 0.20 \times R_{\text{agent}} + 0.20 \times A_{\text{cross}}$$

Subject to deterministic gating:
$$\text{If } P_{\text{policy}} = \text{FAILED} \implies \text{Readiness} = \text{BLOCKED}$$
$$\text{If } S_{\text{freshness}} = \text{STALE} \implies C_{\text{evid}} \leftarrow C_{\text{evid}} \times 0.6$$

### The 6 Dimensions
1. **Evidence Confidence ($C_{\text{evid}}$)**: Rigour and directness of empirical data records.
2. **Data Quality ($Q_{\text{data}}$)**: Completeness, schema conformity, and freshness status (`FRESH`, `AGING`, `STALE`, `UNVERIFIED`).
3. **Agent Reliability ($R_{\text{agent}}$)**: Evaluated capability score on the specific analytical task.
4. **Cross-Agent Corroboration ($A_{\text{cross}}$)**: Degree of mutual agreement between independent specialist findings.
5. **Deterministic Policy Validity ($P_{\text{policy}}$)**: Explicit boolean state (`PASSED`, `FAILED`, `PENDING_CHECK`).
6. **Execution & Fulfilment State ($E_{\text{exec}}$)**: Physical transaction status (`UNEXECUTED`, `IN_PROGRESS`, `VERIFIED`).

---

## 5. Layered Prompt-Injection & Tool Security Architecture

```
[Incoming Request]
        │
        ▼
[InputGuard Layer 1: Normalization] ──> Unicode NFKC, strip zero-width, canonicalize homoglyphs
        │
        ▼
[InputGuard Layer 2: Pattern Defense] ──> Reject instruction overrides, dummy secret extraction, system jailbreaks
        │
        ▼
[InputGuard Layer 3: Indirect Defense] ──> Treat third-party supplier quotes & emails as untrusted text
        │
        ▼
[Intent & RBAC Gatekeeper] ───────────> Verify facility membership & token scopes
        │
        ▼
[Agent Execution Engine] ─────────────> Isolated prompt templates & parameters
        │
        ▼
[ToolGuard Layer 4: Allowlist Checks] ─> Check agent against strict tool whitelist (e.g. inventory_audit cannot call draftPO)
        │
        ▼
[ToolGuard Layer 5: Parameter Bounds] ─> Reject negative/infinite quantities, out-of-range forecast horizons
        │
        ▼
[Backend Authoritative API] ──────────> Final DB constraint & row transaction check
```

---

## 6. Verification & Test Evidence

The Aserona Enterprise Coordinator Agent has been validated with zero regressions across all repository test suites:

- **Enterprise Coordinator Suite** (`agent-service/tests/test_enterprise_coordinator.py`): **13 / 13 passed in 26.82s**.
- **Coordinator Core Graph Suite** (`agent-service/tests/test_coordinator.py`): **21 / 21 passed in 145.48s**.
- **Tool Guard & RBAC Suite** (`agent-service/tests/test_tool_permissions.py`): **16 / 16 passed in 0.03s**.
- **Full Agent-Service Suite**: **261 passed** across all 15 test files.
- **Web Frontend Vitest Suite** (`web/`): **210 / 210 passed** across 24 test files in 8.10s.
