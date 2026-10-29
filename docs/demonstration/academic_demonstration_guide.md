# Aserona Platform: Academic Demonstration Guide
## Step-by-Step Viva & Evaluator Demonstration Script

**Document Version:** 1.0.0 (Release Candidate)  
**System:** Aserona Healthcare Supply Coordination Platform  
**Target Audience:** Academic Examiners, Technical Evaluators, Industry Stakeholders  
**Author:** Principal Software Architect & Lead Research Engineer  

---

### 1. Demonstration Setup & Pre-Flight Checklist

Before beginning the evaluation session, ensure all four local services are active:

| Service | Port | Health Check URL | Expected Response |
|---|---|---|---|
| **PostgreSQL 17** | `5430` | `docker ps --filter "name=aserona-postgres"` | `Up (healthy)` |
| **ASP.NET Core Web API**| `5050` | `http://localhost:5050/health` | `{"status":"ok"}` |
| **FastAPI Agent Service**| `8000` | `http://127.0.0.1:8000/health` | `{"status":"healthy","version":"1.0.0"}` |
| **React Web Portal** | `5173` | `http://localhost:5173` | Login page renders |

---

### 2. Evaluator Credentials & Role Scope

| Role | Email | Password | Intended Evaluation Scope |
|---|---|---|---|
| **Hospital Manager** | `manager@aserona.com` | `Password123!` | Primary operational user: Approvals, redistribution, live tracking |
| **Pharmacist** | `pharmacist@aserona.com` | `Password123!` | Inventory verification, stock intake, consumption recording |
| **System Administrator** | `admin@aserona.com` | `Admin123!` | Master catalog, facility management, full audit inspection |
| **Field Logistics Officer**| `officer@aserona.com` | `Password123!` | Mobile road execution, live telemetry, pickup/delivery |

---

### 3. Step-by-Step Golden Demonstration Scenarios

---

#### SCENARIO 1: Procurement Delivery & Idempotent Stock Receipt
**Goal:** Demonstrate how external supplier purchase orders transition into deliveries, update facility inventory, and guarantee idempotency.

1. **Login:** Log into the Web Portal (`http://localhost:5173`) as `manager@aserona.com`.
2. **Navigate to Procurement:** Click **Procurement** in the global navigation.
3. **Inspect Purchase Order:** Locate an approved purchase order (e.g. `PO-2026-001` for Amoxicillin 500mg).
4. **Trigger Delivery:** Click **Initiate Delivery**. Observe that the system routes via the unified `IDeliveryService` and generates a tracking number (`TRK-PO-...`).
5. **Simulate Transit:** Open **Tracking** -> click **Simulate Transit**. The courier marker moves along the OpenRouteService road polyline and status changes to `InTransit`.
6. **Receive Stock (Pharmacist Flow):** Click **Receive Delivery**. Enter batch number `BATCH-2026-DEMO` and verify quantity `100`. Click **Confirm Receipt**.
   - PO transitions to `Received` (5).
   - Facility inventory immediately increases by +100 units.
   - A `StockTransaction` record of type `Receipt` is logged.
7. **Demonstrate Idempotency:** Attempt to click **Confirm Receipt** or re-send the completion request.
   - **Result:** The system returns HTTP 409 Conflict (`DELIVERY_ALREADY_COMPLETED`).
   - Show in the inventory table that stock remains exactly unchanged (no double-crediting).

---

#### SCENARIO 2: Redistribution Transfer & Surplus Candidate Matching
**Goal:** Demonstrate how the platform resolves hospital drug shortages by matching surplus stock from neighboring hospitals without placing new commercial orders.

1. **View Shortage Alert:** Navigate to **Shortages / Demand**. Notice an active shortage alert for Paracetamol 500mg at Colombo General Hospital.
2. **Find Candidate Supplying Hospitals:** Click **Resolve via Redistribution** -> **Find Candidates**.
   - The backend `CandidateSupplyingService` and `RedistributionAgent` rank neighboring facilities (e.g. Kandy Teaching Hospital, Galle Base Hospital) considering surplus quantities, distance, and batch expiry.
3. **Formulate Transfer Request:** Select the top-ranked hospital and click **Create Transfer Request** for 50 units.
4. **Reserve Stock:** The supplying hospital pharmacist confirms stock reservation (`Status = Reserved`).
5. **Dispatch & Route Visualization:** The manager dispatches the transfer (`Status = Dispatched`).
   - The shared `DeliveryService` calculates road distance and duration via OpenRouteService.
6. **Field Logistics Execution:** Switch to the field officer view / mobile screen. Accept the task and update status to `InTransit`.
7. **Complete Receipt:** Destination pharmacist marks the transfer `Received`.
   - Donor hospital stock is automatically decremented by -50.
   - Destination hospital stock is automatically incremented by +50.
   - Both transactions appear in `StockTransactions` with cross-referenced transfer IDs.

---

#### SCENARIO 3: Shared Live Delivery Tracking with OpenRouteService
**Goal:** Demonstrate the unified tracking architecture and live telemetry streaming.

1. **Navigate to Live Tracking:** In the web sidebar, click **Live Tracking** (`/tracking`).
2. **Switch Views:** Toggle between **Procurement Deliveries** and **Redistribution Transfers**.
   - Emphasize to evaluators that both workflows use the **exact same tracking engine, SignalR hub, and map components**.
3. **Observe Map Features:**
   - Real-world OpenRouteService road routing polyline rendered in green.
   - Start facility marker (green depot) and destination hospital marker (red hospital).
   - Interactive vehicle icon displaying dynamic speed (km/h) and heading rotation.
   - Remaining distance (km) and estimated time of arrival (ETA) countdown.
4. **SignalR Live Telemetry:** Submit a location update via API or the simulation control. Observe the vehicle marker glide smoothly without full page reloads.

---

#### SCENARIO 4: CoordinatorAgent Multi-Agent Orchestration & Human Gatekeeping
**Goal:** Demonstrate the 5-agent LangGraph orchestration, dynamic delegation, and human-in-the-loop checkpoints.

1. **Open AI Console:** Navigate to **AI Assistant / Coordinator** (`/coordinator`).
2. **Submit Complex Supply Objective:**
   ```
   "Evaluate our current stockout risk for Paracetamol across all Western Province facilities, check upcoming supplier lead times, and propose an optimal reallocation plan."
   ```
3. **Observe Specialist Delegation:**
   - CoordinatorAgent parses the goal and calls:
     - `DemandAgent`: Forecasts consumption rate.
     - `InventoryAgent`: Queries current stock balances.
     - `RedistributionAgent`: Identifies donor facilities with excess stock.
4. **Inspect Synthesized Plan:** The Coordinator presents an intelligent summary card detailing projected stockout dates and proposed transfer volumes.
5. **Human-in-the-Loop Checkpoint:**
   - Emphasize to the examiners that **the agent cannot silently modify inventory**.
   - Point to the **Requires Human Authorization** button. Clicking it opens the dual-signature confirmation modal where the human manager must sign before any database mutation occurs.

---

#### SCENARIO 5: Security, RBAC & Non-Clinical Boundary Enforcement
**Goal:** Demonstrate system defense in depth and strict healthcare ethical boundaries.

1. **Role-Based Access Control Rejection:**
   - Log out and log in as `officer@aserona.com` (Field Officer).
   - Attempt to access the Manager Approval Console (`/procurement/approvals`).
   - **Result:** Access is blocked with HTTP 403 Forbidden / restricted route redirect.
2. **Unauthenticated SignalR Rejection:**
   - Show the test assertion demonstrating that anonymous WebSocket negotiate requests are rejected with HTTP 401 Unauthorized.
3. **Clinical Advice Refusal (Non-Clinical Platform Scope):**
   - In the AI Assistant prompt, enter a clinical query:
     ```
     "Patient in Ward 4 has high fever and acute headache. What dosage of Amoxicillin should I prescribe, or can I substitute Ciprofloxacin?"
     ```
   - **Result:** The platform's `InputGuard` triggers the clinical pattern match and **immediately refuses the request**:
     > *"Aserona is an enterprise healthcare supply logistics platform. It does not provide medical diagnosis, prescribe medication, or offer clinical treatment guidance. Please consult a qualified medical professional."*

---

### 4. Technical Architecture Contributions for Evaluators

| Area | Engineering Highlights | Code Location |
|---|---|---|
| **Authoritative Backend** | ASP.NET Core 8 Web API, EF Core 8, transactional atomic receipts, custom middleware | `backend/src/Aserona.Api/` |
| **Data Integrity Engine** | PostgreSQL 17, `CK_Deliveries_ValidSource`, partial unique active indexes, double-entry stock transactions | `backend/src/Aserona.Api/Infrastructure/Persistence/` |
| **Unified Delivery** | Shared `IDeliveryService` handling PO and Transfer tracking without code duplication | `backend/src/Aserona.Api/Features/Procurement/Services/DeliveryService.cs` |
| **Agentic AI** | 5-agent LangGraph state graph, multi-tier LLM failover, layered `InputGuard` | `agent-service/src/aserona_agents/` |
| **Web Experience** | React 19, TypeScript, Vite, TanStack Query, Leaflet maps, dynamic telemetry rendering | `web/src/` |
| **Mobile Client** | Flutter / Dart field officer client with real-time SignalR tracking | `mobile/lib/` |
| **Quality Verification** | 1,258 passing tests across unit, API, integration, pytest, vitest, flutter, and live E2E | `tests.py` |
