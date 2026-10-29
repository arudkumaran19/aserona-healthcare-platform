# Aserona Platform: Database Architecture & Schema Specification
## PostgreSQL 17 Persistence Engine, Integrity Constraints & Index Architecture

**Document Version:** 1.0.0 (Release Candidate)  
**System:** Aserona Healthcare Supply Coordination Platform  
**Target Release:** Controlled Release & Academic Demonstration  
**Author:** Principal Database Architect & Data Integrity Engineer  

---

### 1. Database Architecture & Engine Overview

The persistence tier of the Aserona platform is built on **PostgreSQL 17** (operating on containerized port `5430`), mapped to Entity Framework Core 8 via the `Npgsql.EntityFrameworkCore.PostgreSQL` driver.

#### Core Structural Metrics:
- **Total Tables in Public Schema:** 51
- **Primary Schema:** `public`
- **Isolation Level:** Read Committed (with explicit serializable/snapshot transactions for inventory transfers)
- **Engine-Level Constraints:** Foreign Keys, Non-Null constraints, Enums, Unique Indexes, and Check Constraints
- **Audit Logging:** Continuous append-only logging to `SystemAuditLogs`

---

### 2. Primary Domain Entities & ER Model

```mermaid
erDiagram
    Facilities ||--o{ InventoryBalances : "houses"
    Facilities ||--o{ PurchaseOrders : "requests"
    Facilities ||--o{ TransferRequests : "source/destination"
    Medicines ||--o{ InventoryBalances : "identifies"
    Medicines ||--o{ transfer_items : "transfers"
    Suppliers ||--o{ PurchaseOrders : "fulfills"
    PurchaseOrders ||--o{ Deliveries : "procurement delivery (1:1 active)"
    TransferRequests ||--o{ Deliveries : "redistribution delivery (1:1 active)"
    TransferRequests ||--o{ transfer_items : "contains"
    Facilities ||--o{ StockTransactions : "records"
    Medicines ||--o{ StockTransactions : "adjusts"
    AspNetUsers ||--o{ SystemAuditLogs : "acts"
```

---

### 3. Core Tables Specification

#### 3.1 `Deliveries` (Authoritative Shared Delivery Entity)
Stores delivery route, status, telemetry, and source associations for both procurement and redistribution.

| Column | Data Type | Nullable | Constraints & Description |
|---|---|---|---|
| `Id` | `UUID` | No | Primary Key |
| `SourceType` | `INT4` | No | `1` = Procurement, `2` = Redistribution |
| `PurchaseOrderId` | `UUID` | Yes | Foreign Key -> `PurchaseOrders(Id)` |
| `TransferRequestId` | `UUID` | Yes | Foreign Key -> `TransferRequests(Id)` |
| `OriginFacilityId` | `UUID` | Yes | Foreign Key -> `Facilities(Id)` (Supplier warehouse or donor hospital) |
| `DestinationFacilityId`| `UUID` | Yes | Foreign Key -> `Facilities(Id)` (Receiving hospital) |
| `Status` | `VARCHAR(50)` | No | `Pending`, `Dispatched`, `InTransit`, `Delivered`, `Cancelled` |
| `TrackingNumber` | `VARCHAR(100)` | No | Unique tracking code (e.g. `TRK-PO-001`, `TRK-TR-001`) |
| `EstimatedDistanceKm` | `FLOAT8` | Yes | Calculated road distance (from OpenRouteService or Haversine) |
| `EstimatedDurationMinutes`| `FLOAT8`| Yes | Estimated transit duration |
| `RoutingProvider` | `VARCHAR(50)` | Yes | `OpenRouteService` or `HaversineFallback` |
| `RoutePolyline` | `TEXT` | Yes | Encoded polyline geometry for route visualization |
| `LastLatitude` | `FLOAT8` | Yes | Last reported GPS latitude (`[-90, 90]`) |
| `LastLongitude` | `FLOAT8` | Yes | Last reported GPS longitude (`[-180, 180]`) |
| `LastLocationAt` | `TIMESTAMPTZ` | Yes | Timestamp of latest telemetry point |
| `DispatchedAt` | `TIMESTAMPTZ` | Yes | Timestamp when courier departed origin |
| `DeliveredAt` | `TIMESTAMPTZ` | Yes | Timestamp when physical receipt was verified |
| `AssignedCourierId` | `VARCHAR(100)`| Yes | Identifier of assigned field officer |
| `Notes` | `TEXT` | Yes | Operational logistics notes |
| `CreatedAt` | `TIMESTAMPTZ` | No | Creation timestamp |
| `UpdatedAt` | `TIMESTAMPTZ` | No | Last modification timestamp |

#### 3.2 `PurchaseOrders` (Procurement Orders)
| Column | Data Type | Description |
|---|---|---|
| `Id` | `UUID` | Primary Key |
| `OrderNumber` | `VARCHAR(50)` | Unique human-readable purchase order reference |
| `SupplierId` | `UUID` | Foreign Key -> `Suppliers(Id)` |
| `FacilityId` | `UUID` | Destination hospital Foreign Key -> `Facilities(Id)` |
| `Status` | `INT4` | `Draft (0)`, `Submitted (1)`, `Approved (2)`, `Dispatched (3)`, `InTransit (4)`, `Received (5)`, `Cancelled (6)` |
| `TotalAmount` | `NUMERIC(18,2)` | Total procurement monetary commitment |
| `ReceivedAt` | `TIMESTAMPTZ` | Timestamp of warehouse receipt |

#### 3.3 `TransferRequests` & `transfer_items` (Redistribution Transfers)
| Column | Data Type | Description |
|---|---|---|
| `Id` | `UUID` | Primary Key |
| `TransferNumber` | `VARCHAR(50)` | Unique transfer reference (e.g. `TR-2026-001`) |
| `SourceFacilityId` | `UUID` | Supplying / donor hospital |
| `DestinationFacilityId`| `UUID` | Requesting hospital |
| `MedicineId` | `UUID` | Primary medicine identifier |
| `Quantity` | `INT4` | Total units requested |
| `Status` | `VARCHAR(50)` | `Draft`, `Requested`, `Approved`, `Reserved`, `Dispatched`, `InTransit`, `Received`, `Rejected`, `Cancelled` |
| `Priority` | `VARCHAR(20)` | `Normal`, `Urgent`, `Critical` |
| `ReceivedAt` | `TIMESTAMPTZ` | Verified delivery receipt timestamp |

#### 3.4 `InventoryBalances` & `StockTransactions`
- `InventoryBalances`: Current state table storing `QuantityOnHand` and `QuantityReserved` per `(FacilityId, MedicineId)` pair.
- `StockTransactions`: Immutable double-entry ledger recording all physical stock additions, reservations, releases, and disbursements.
  - Types: `Receipt`, `Issue`, `Adjustment`, `Reservation`, `Release`.
  - Invariant: `BalanceAfter` must equal the exact new balance after adjustment.

---

### 4. Engine-Level Integrity Constraints

#### 4.1 Check Constraint: `CK_Deliveries_ValidSource`
Enforced at the database engine level and in Entity Framework Core Fluent API to guarantee delivery source exclusivity:
```sql
ALTER TABLE "Deliveries" ADD CONSTRAINT "CK_Deliveries_ValidSource"
CHECK (
  ("PurchaseOrderId" IS NOT NULL AND "TransferRequestId" IS NULL AND "SourceType" = 1) OR
  ("TransferRequestId" IS NOT NULL AND "PurchaseOrderId" IS NULL AND "SourceType" = 2)
);
```

**Verified Invariants:**
1. A delivery **must not** have both `PurchaseOrderId` and `TransferRequestId` null (orphan delivery rejected).
2. A delivery **must not** have both `PurchaseOrderId` and `TransferRequestId` populated (conflicting sources rejected).
3. If `SourceType` is `1` (Procurement), `PurchaseOrderId` must be present and `TransferRequestId` must be null.
4. If `SourceType` is `2` (Redistribution), `TransferRequestId` must be present and `PurchaseOrderId` must be null.

#### 4.2 Partial Unique Indexes for Active Deliveries
Prevents multiple concurrent active deliveries for the same order while allowing historical cancelled deliveries:
```sql
-- Procurement partial index
CREATE UNIQUE INDEX "IX_Deliveries_PurchaseOrderId_Active" 
ON "Deliveries" ("PurchaseOrderId")
WHERE ("PurchaseOrderId" IS NOT NULL AND "Status" <> 'Cancelled');

-- Redistribution partial index
CREATE UNIQUE INDEX "IX_Deliveries_TransferRequestId_Active" 
ON "Deliveries" ("TransferRequestId")
WHERE ("TransferRequestId" IS NOT NULL AND "Status" <> 'Cancelled');
```

---

### 5. Idempotent Initialization & Migration Reproducibility

Database initialization is managed through [`DbInitializer.cs`](file:///c:/Users/arudk/Downloads/medistock/backend/src/Aserona.Api/Data/DbInitializer.cs).

#### Reproducibility Guarantees:
1. **Schema Self-Healing:** On startup, the backend verifies the existence of all 51 tables. If a column, constraint, or partial unique index is missing, it creates it using safe conditional SQL (`ADD COLUMN IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`).
2. **Idempotency:** Re-running the application on an existing database checks for existing constraints and indexes before applying them, preventing errors or table locks.
3. **Seed Isolation:** Default master data (reference hospitals in Colombo, Kandy, Galle; essential medicines; demo users) is inserted using `IF NOT EXISTS` / `AnyAsync` guards to protect user and test data.
