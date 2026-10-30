# Aserona Platform: Final System Architecture
## Comprehensive Multi-Tier Architecture & Engineering Blueprint

**Document Version:** 1.0.0 (Release Candidate)  
**System:** Aserona Healthcare Supply Coordination Platform  
**Target Release:** Controlled Release & Academic Demonstration  
**Author:** Principal Software Architect & Engineering Lead  

---

### 1. Architectural Vision & Scope

The **Aserona Healthcare Supply Coordination Platform** is a secure, distributed, enterprise-grade system designed to prevent and resolve critical medicine shortages across healthcare facility networks.

The platform coordinates **procurement** (external supplier replenishment) and **redistribution** (inter-facility transfers from surplus to shortage hospitals) while strictly operating within a **non-clinical healthcare supply boundary** (logistics, inventory levels, routing, demand forecasting; never patient diagnosis, prescriptions, or clinical drug substitution).

```
+----------------------------------------------------------------------------------------------------+
|                                      PRESENTATION TIER                                             |
|                                                                                                    |
|    +------------------------------------------+      +----------------------------------------+    |
|    |      React 19 / TypeScript Web Portal    |      |         Flutter 3.24+ Mobile App       |    |
|    |  (Facility Managers, Pharmacists, Admins)|      |       (Field Logistics Officers)       |    |
|    +--------------------+---------------------+      +-------------------+--------------------+    |
|                         |                                                |                         |
|                         | REST API / SignalR Real-Time Telemetry         |                         |
+-------------------------|------------------------------------------------|-------------------------+
                          v                                                v
+----------------------------------------------------------------------------------------------------+
|                                    APPLICATION & API TIER                                          |
|                                                                                                    |
|    +------------------------------------------------------------------------------------------+    |
|    |                     ASP.NET Core 8 Web API (Authoritative Backend)                       |    |
|    |  - Controllers: Auth, Inventory, Procurement, Redistribution, Deliveries, Shortage, Reports|
|    |  - Unified Delivery Architecture: IDeliveryService / DeliveryService                      |    |
|    |  - Real-Time Communication: SignalR TransferHub (Location & Status Events)               |    |
|    |  - Security & Audit: RBAC, Resource Authorization, ISystemAuditService                    |    |
|    |  - Routing Service: OpenRouteService Client + Deterministic Haversine Fallback Engine     |    |
|    +----------------------------+-----------------------------------+-------------------------+    |
+---------------------------------|-----------------------------------|------------------------------+
                                  |                                   |                              
                                  | Internal Agent Gateway            | Entity Framework Core 8      
                                  v                                   v                              
+------------------------------------------------------+  +------------------------------------------+
|                 AI AGENT TIER                        |  |             PERSISTENCE TIER             |
|                                                      |  |                                          |
|    +--------------------------------------------+    |  |    +--------------------------------+    |
|    |  FastAPI / LangGraph Agent Service (Py3.12)|    |  |    |  PostgreSQL 17 Database Engine |    |
|    |  - CoordinatorAgent (LangGraph StateGraph) |    |  |    |  - 51 Authoritative Tables     |    |
|    |  - Specialist Agents:                      |    |  |    |  - CK_Deliveries_ValidSource   |    |
|    |      * DemandAgent (Forecasting & Trends)  |    |  |    |  - Partial Unique Active Indx  |    |
|    |      * InventoryAgent (Stock & Balances)   |    |  |    |  - Idempotent DbInitializer    |    |
|    |      * ProcurementAgent (PO & Suppliers)   |    |  |    |  - Transactional Atomicity     |    |
|    |      * RedistributionAgent (Transfers)     |    |  |    +--------------------------------+    |
|    |  - CapabilityRegistry & Tool Permissions   |    |  +------------------------------------------+
|    |  - Multi-Layer InputGuard & Safety Checks  |    |
|    |  - Human-in-the-Loop Approval Checkpoints  |    |
|    +--------------------------------------------+    |
+------------------------------------------------------+
```

---

### 2. Multi-Tier Subsystem Specifications

#### 2.1 Web Presentation Tier (React 19 / TypeScript)
- **Technology:** React 19, TypeScript 5.9, Vite 8, React Router v7, TanStack Query v5, Leaflet / React-Leaflet, Framer Motion.
- **Responsibility:** Provides responsive, accessible, high-performance dashboards for Hospital Administrators, Procurement Managers, Pharmacists, and Inventory Officers.
- **Key Modules:**
  - `features/auth`: JWT authentication, facility scoping, token refresh lifecycle.
  - `features/procurement`: Purchase order generation, dual-signature approval workflows, warehouse stock receipt.
  - `features/redistribution`: Surplus-to-shortage candidate matching, transfer lifecycle monitoring, route preview.
  - `features/delivery`: Unified live tracking page with interactive OpenRouteService route polylines and simulated/live telemetry differentiation.
  - `features/coordinator`: Natural language management console, intelligent UI cards, human confirmation modals.

#### 2.2 Mobile Client Tier (Flutter 3.24+)
- **Technology:** Flutter / Dart, Provider state management, SignalR client, Flutter Map.
- **Responsibility:** Field officer operational companion for on-the-road execution:
  - Task assignment inbox and acceptance/decline flow.
  - Pickup verification (`Reserved` -> `InTransit`).
  - Background and live GPS location transmission (`POST /api/deliveries/{id}/location`).
  - Delivery verification and handoff (`InTransit` -> `Delivered`).
  - Stale telemetry indicators and offline-safe UI states.

#### 2.3 Authoritative Application Tier (ASP.NET Core 8 Web API)
- **Technology:** ASP.NET Core 8, C# 12, Entity Framework Core 8, Microsoft SignalR, FluentValidation.
- **Responsibility:** Authoritative source of business logic, invariant enforcement, state transitions, security, and audit logging.
- **Core Design Principles:**
  - **Authoritative Backend:** The backend is the sole source of truth for stock quantities, financial commitments, and workflow statuses. LLMs and frontend clients cannot mutate state directly.
  - **Unified Delivery Service:** Both procurement and redistribution route through `IDeliveryService` and `DeliveryService`, ensuring identical route calculation, telemetry tracking, and status broadcasts without duplication.
  - **Transaction Boundaries:** State mutations (receipt, dispatch, stock adjustments) execute within database transactions with rollback on failure.
  - **Idempotent Endpoints:** Delivery delivery completion and transfer receipts enforce status checks and reject duplicates with HTTP 409/400.

#### 2.4 AI Agent Orchestration Tier (FastAPI / LangGraph)
- **Technology:** Python 3.12, FastAPI, LangGraph, Pydantic v2, LangChain Google GenAI / Ollama provider fallback.
- **Architecture:** 5-Agent Hub-and-Spoke topology:
  1. **CoordinatorAgent:** Shared LangGraph supervisor. Parses user intent, validates schemas, delegates sub-tasks to specialist agents, aggregates findings, and enforces human-in-the-loop checkpoints.
  2. **DemandAgent:** Forecasts consumption trends, detects sudden anomalies, and evaluates stockout risks.
  3. **InventoryAgent:** Inspects facility stock levels, batches, expiry risks, and burn rates.
  4. **ProcurementAgent:** Formulates purchase orders, analyzes supplier lead times and historical risk scores.
  5. **RedistributionAgent:** Computes facility distance, evaluates surplus capacity, and generates transfer proposals.
- **Safety & Guardrails:**
  - `InputGuard`: Strips zero-width unicode, homoglyphs, and prompt injection attempts.
  - `Clinical Boundary Check`: Refuses medical diagnosis, patient prescriptions, or drug substitution requests.
  - `ToolGuard & RBAC`: Verifies user role before invoking tools; prevents unauthorized mutations.

#### 2.5 Persistence Tier (PostgreSQL 17)
- **Technology:** PostgreSQL 17 on port 5430.
- **Key Tables:** 51 tables in `public` schema covering identity, inventory balances, facility inventories, purchase orders, transfer requests, deliveries, stock transactions, and system audit logs.
- **Integrity Invariants:**
  - Check constraint `CK_Deliveries_ValidSource` guarantees exclusive association with either a Purchase Order (`SourceType = 1`) or Transfer Request (`SourceType = 2`).
  - Partial unique indexes prevent concurrent active deliveries for the same source order.

---

### 3. Shared Delivery Architecture

A critical architectural milestone achieved in Aserona is the unification of logistics tracking.

```mermaid
graph TD
    A[Procurement PO Approved] -->|POST /api/deliveries/purchase-orders| C[Authoritative DeliveryService]
    B[Redistribution Transfer Approved] -->|POST /api/deliveries/transfers| C
    C -->|CalculateRouteAsync| D[RoutingService]
    D -->|Primary| E[OpenRouteService REST API]
    D -->|Fallback| F[Deterministic Haversine Engine]
    C -->|Write State| G[(PostgreSQL Deliveries Table)]
    C -->|Broadcast| H[SignalR TransferHub]
    H -->|DeliveryLocationUpdated| I[Web Tracking Page]
    H -->|DeliveryStatusChanged| J[Mobile Field Client]
    C -->|Audit Event| K[SystemAuditLogs]
```

---

### 4. Security, Isolation & Trust Boundaries

1. **Authentication & Authorization Boundary:**
   - Stateless JWT tokens signed with HMAC-SHA256.
   - Strict role hierarchy (`Admin`, `Manager`, `Pharmacist`, `LogisticsOfficer`).
   - SignalR negotiation endpoint enforces `[Authorize]`.
2. **Internal Agent Gateway:**
   - Secret-bearing internal token (`AGENT_SERVICE_TOKEN`) isolates backend-to-agent communication. External clients cannot invoke agent service endpoints directly.
3. **Data Integrity & Audit:**
   - Every status change, stock deduction, and delivery receipt logs an immutable audit event into `SystemAuditLogs` with actor identity, before/after states, and timestamp.
4. **Clinical Boundary Enforcement:**
   - Platform explicitly restricted to logistics coordination. Non-clinical guardrails reject patient-specific clinical queries.

---

### 5. Multi-Tenant Isolation & Supplier B2B Collaboration Architecture

A cornerstone architectural capability established in Phase 01 is enterprise multi-tenant isolation and secure B2B supplier collaboration.

#### 5.1 Tenant Identity & Authorization Model
- **`TenantType` Domain Hierarchy:**
  - `Hospital (0)`: Healthcare provider facilities managing localized medicine inventory, dispensing stock, and participating in redistribution.
  - `Supplier (1)`: External pharmaceutical manufacturers and distributors bidding on and fulfilling awarded purchase orders.
  - `LogisticsPartner (2)`: Dedicated freight, cold-chain, and courier delivery operators.
  - `RegulatoryAuthority (3)`: Ministry of Health and NMRA regulatory auditors with national global oversight.
- **`ITenantContext` & Server-Side Claims:**
  - Standardized contract implemented by `CurrentUserService` injected into ASP.NET Core DI.
  - Evaluates `tenant_type`, `facility_id`, `supplier_id`, and `facility_scope` claims directly from validated JWT tokens.
  - Exposes deterministic boolean boundary queries: `IsGlobalScope`, `IsInFacilityScope(Guid)`, and `IsInSupplierScope(Guid)`.
- **Database Mutual Exclusivity Check Constraint:**
  - `CK_User_TenantExclusivity` constraint on `AspNetUsers`:
    `("TenantType" = 0 AND "SupplierId" IS NULL) OR ("TenantType" = 1 AND "SupplierId" IS NOT NULL AND "FacilityId" IS NULL) OR ("TenantType" NOT IN (0, 1))`
  - Guarantees at the relational database level that no user can simultaneously belong to both a Hospital and a Supplier.

#### 5.2 Data Layer Tenant Isolation (EF Core Query Filters)
- **Purchase Order Query Filter:**
  - `PurchaseOrder` queries automatically clamp supplier tenants to their own awarded purchase orders (`po.SupplierId == CurrentSupplierId`), and clamp hospital tenants to their facility's orders (`po.FacilityId == CurrentFacilityId`), while preserving global visibility for regulatory and system administration.
- **Inventory Balance Query Filter:**
  - `InventoryBalance` queries automatically exclude all supplier tenants (`!IsSupplierTenant`), guaranteeing zero leakage of hospital inventory balances to external pharmaceutical vendors.

#### 5.3 Supplier Collaboration & Advance Shipping Notice (ASN) Workflow
- **Awarded PO Inspection:** Suppliers authenticate via `SupplierPortalController` under policy `SupplierPortalAccess` to review purchase orders, delivery destinations, and line-item schedules.
- **ETA Updates:** Suppliers can proactively revise `ExpectedDeliveryDate` on active deliveries with future date validation and audit logging.
- **Advance Shipping Notice (`POST /api/supplier/purchase-orders/{id}/asn`):**
  - Registers carrier name, tracking telemetry number, and estimated arrival date.
  - Validates line items against approved purchase orders with quantity upper-bounds.
  - Enforces clinical safety batch validation (expiry date must be at least 30 days in the future).
  - Idempotency guard prevents duplicate tracking number collisions on active shipments.
  - **Receiving Dock Invariant:** Creating an ASN transitions delivery to `Dispatched` state, but **never mutates `InventoryBalance` or marks goods as `Received`**. Physical inventory receiving remains strictly under hospital store staff control upon physical dock inspection.

#### 5.4 AI Agent Tenant Security & Containment
- **Tenant Context Extraction:** Python agent service (`agent-service/src/aserona_agents/safety/rbac.py`) extracts `tenant_type`, `facility_id`, `supplier_id`, and `is_global` from caller claims.
- **`ToolGuard` Supplier Containment:**
  - Defined `SUPPLIER_PROHIBITED_TOOLS` covering 17 internal clinical and inventory tools (`getInventory`, `auditFacilityStock`, `getConsumptionHistory`, `calculateForecast`, `getTransferRequest`, etc.).
  - Rejects supplier tenant attempts to invoke clinical/inventory tools with `ToolNotAllowedError`.
  - Automatically clamps tool arguments (`supplier_id` locked to caller's supplier, `facility_id` locked to authorized facility scope).

