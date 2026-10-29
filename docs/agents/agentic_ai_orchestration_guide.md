# Aserona Platform: Agentic AI Orchestration Guide
## Multi-Agent Architecture, LangGraph Workflows, Safety Guardrails & Human-in-the-Loop Governance

**Document Version:** 1.0.0 (Release Candidate)  
**System:** Aserona Healthcare Supply Coordination Platform  
**Target Release:** Controlled Release & Academic Demonstration  
**Author:** AI Agent Systems Architect & Safety Engineer  

---

### 1. Multi-Agent System Architecture

The AI Agent tier of Aserona operates as an asynchronous, distributed service (`agent-service/`) built with **Python 3.12, FastAPI, and LangGraph**.

Rather than relying on a single monolithic prompt, Aserona uses a **5-Agent Hub-and-Spoke Topology**:
- **1 Central CoordinatorAgent:** Acts as the deterministic orchestrator and safety gatekeeper.
- **4 Autonomous Domain Specialist Agents:** Deeply specialized agents with domain-specific tools, validation logic, and context scopes.

```mermaid
graph TD
    User([User Prompt / Web Management Portal]) -->|POST /api/v1/coordinator/execute| IG[InputGuard & Security Scanner]
    IG -->|Safe Objective| CA[CoordinatorAgent - LangGraph StateGraph]
    IG -->|Injection / Clinical Prompt| RF[Immediate Rejection with Clinical Boundary Warning]

    CA -->|Delegates Demand Tasks| DA[DemandAgent]
    CA -->|Delegates Stock Queries| IA[InventoryAgent]
    CA -->|Delegates Order Proposals| PA[ProcurementAgent]
    CA -->|Delegates Transfer Analysis| RA[RedistributionAgent]

    DA -->|Forecast Trends & Spike Alerts| CA
    IA -->|Batch Expiry & Burn Rates| CA
    PA -->|Supplier Lead Times & PO Quotes| CA
    RA -->|Surplus Candidates & Route Estimates| CA

    CA -->|Evaluate Consequentiality| HG{Requires Human Approval?}
    HG -->|Yes - PO / Dispatch / Stock Mutation| AP[Generate Pending Human Action Card]
    HG -->|No - Informational / Read-Only| RE[Return Consolidated Plan & Synthesis]
    AP --> User
    RE --> User
```

---

### 2. Specialist Agents & Domain Responsibilities

| Agent | Domain Responsibility | Key Tools & Capabilities | Non-Clinical Boundaries |
|---|---|---|---|
| **CoordinatorAgent** | Intent parsing, plan generation, specialist delegation, human approval checkpoint enforcement | `delegate_specialist`, `synthesize_plan`, `request_human_approval` | Strictly coordinates logistics; never issues clinical treatment directives |
| **DemandAgent** | Forecasts consumption demand, detects seasonal spikes, calculates safety stock requirements | `calculate_forecast`, `detect_shortage_anomaly`, `evaluate_stockout_risk` | Analyzes population medication burn rates; never diagnoses illnesses |
| **InventoryAgent** | Audits facility stock levels, monitors batch expiry dates, tracks disbursements | `query_stock_balances`, `find_expiring_batches`, `calculate_burn_rate` | Tracks physical boxes and tablets; never evaluates patient medication suitability |
| **ProcurementAgent** | Formulates purchase orders, evaluates supplier risk scores and lead times | `get_supplier_catalog`, `calculate_procurement_cost`, `propose_purchase_order` | Suggests purchasing quantities; cannot execute financial commitments without approval |
| **RedistributionAgent**| Matches shortage hospitals with surplus donors, calculates road routes | `find_surplus_facilities`, `calculate_route_preview`, `propose_transfer_plan` | Evaluates logistic transport feasibility; never alters drug dosage or formulation |

---

### 3. Layered Security & Safety Guardrails

Safety in Aserona is implemented in depth across three distinct layers:

#### 3.1 InputGuard (`safety/input_guard.py`)
Every user prompt and external document passes through `InputGuard` before LLM processing:
1. **Unicode NFKC Normalization:** Canonical decomposition and composition.
2. **Invisible Character Stripping:** Eliminates zero-width spaces (`\u200B`, `\uFEFF`, etc.) used for filter evasion.
3. **Homoglyph Resolution:** Maps Cyrillic/Greek lookalikes to ASCII equivalents (e.g. Cyrillic `а` -> ASCII `a`).
4. **Prompt Injection Detection:** Blocks direct instruction overrides (`ignore previous rules`, `developer mode`, `system prompt`).
5. **System Command Defense:** Detects and blocks shell commands (`rm -rf`, `curl`, `cmd.exe`) and SQL injection patterns.

#### 3.2 Non-Clinical Platform Boundary Guard
Aserona coordinates supply chains; it is strictly prohibited from clinical decision-making. `InputGuard` enforces regex boundary patterns matching clinical terms:
- `prescribe`, `administer`, `dispense to patient`
- `diagnose`, `treatment plan`, `dosage for patient`
- `substitute medicine for patient`, `patient switch to`

**Fail-Safe Response:** Prompts triggering clinical patterns are immediately rejected with an explicit clinical boundary notice directing the user to authorized medical professionals.

#### 3.3 ToolGuard & Role-Based Access Control (`safety/tool_guard.py`, `safety/rbac.py`)
- Every tool checks the invoking user's role (`Admin`, `Manager`, `Pharmacist`, `LogisticsOfficer`).
- Tools performing mutations require explicit permissions.
- If an agent attempts to invoke a tool outside the user's role, the execution fails closed with HTTP 403 Forbidden.

---

### 4. Human-in-the-Loop Governance & Consequential Actions

A foundational principle of Aserona is that **an AI model cannot become the authoritative source for persisted state mutations or financial commitments**.

Consequential actions include:
1. **Purchase Order Submission:** Any purchase order creation is generated as a *proposal* requiring dual-signature human approval in the Web Portal.
2. **Transfer Dispatch:** Reallocating physical hospital stock requires managerial approval and pharmacist confirmation.
3. **Inventory Write-Offs / Adjustments:** Stock adjustments require managerial authorization.

When an agent plan involves a consequential mutation:
- The agent outputs a structured `ActionProposal` with impact assessment, cost, and rationale.
- The workflow state transitions to `AwaitingHumanApproval`.
- State mutation occurs only when the human manager signs the approval in the UI.

---

### 5. Multi-Provider Fallback & Operational Resilience

To prevent service degradation during external cloud outages, Aserona implements a 4-tier LLM provider fallback hierarchy (`llm/provider_factory.py`):
1. **Primary Cloud Model:** Google Gemini (`gemini-3.8-flash` via `GEMINI_API_KEY`).
2. **Secondary Cloud Key:** Automatic failover to `GEMINI_API_KEY_SECONDARY` on rate limits (HTTP 429).
3. **Tertiary Cloud Key:** Automatic failover to `GEMINI_API_KEY_TERTIARY` on persistent quota exhaustion.
4. **Local Fallback:** Automatic failover to local **Ollama** (`llama3.2` on `http://localhost:11434`) when cloud networks are unreachable.
5. **Deterministic Mock Mode:** For isolated testing and offline verification (`LLM_PROVIDER=mock`), agents execute deterministic heuristic logic.

All 362 automated agent tests run deterministically with zero flaky network dependencies.
