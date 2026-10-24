# Database Architecture: Dual EF Core Context Investigation & Rationale

**Document Version:** 1.0.0  
**Status:** Approved Architecture Baseline  
**Product:** Aserona Healthcare Coordination Platform  

---

## Executive Summary

The Aserona backend maintains two distinct Entity Framework Core `DbContext` instances within the `MediStock.Api` assembly:
1. `ApplicationDbContext` (under `Infrastructure/Persistence/`)
2. `MediStockDbContext` (under `Data/`)

Per the transformation charter (Condition 6), this architecture was audited rather than subjected to high-risk cosmetic migrations. This document details the exact entity responsibilities, database table mapping, migration strategies, and architectural rationale for maintaining this bounded-context separation.

---

## 1. Context Inventory & Domain Boundaries

### A. `ApplicationDbContext`
- **Location:** `backend/src/MediStock.Api/Infrastructure/Persistence/ApplicationDbContext.cs`
- **Base Class:** `IdentityDbContext<ApplicationUser, IdentityRole<Guid>, Guid>`
- **Domain Responsibilities:**
  - **Identity & Access Control:** Users, Roles, Claims, Logins, Refresh Tokens (`AspNetUsers`, `AspNetRoles`, `RefreshTokens`)
  - **Master Healthcare Catalog:** Medicines, Active Ingredients, ATC Codes, Storage Temperature Tiers (`Medicines`)
  - **Inventory & Batch Operations:** Batches, Expiry Dates, Stock Balances, FEFO allocations, Stock Transactions (`Batches`, `StockBalances`, `StockTransactions`)
  - **Facility Master Data:** Hospitals, Regional Distribution Hubs, Peripheral Units (`Facilities`, `UserFacilities`)
  - **Autonomous Procurement & Suppliers:** Certified Vendors, Pricing, Cold-Chain Tiers, Purchase Orders, Line Items, Deliveries (`Suppliers`, `PurchaseOrders`, `PurchaseOrderItems`, `Deliveries`)
  - **Demand & Shortage Forecasting:** Daily Consumption Logs, Moving Average & Exponential Smoothing Forecasts, Clinical Shortage Alerts, Automated Reorder Rules (`ConsumptionRecords`, `DemandForecasts`, `ShortageAlerts`, `ReorderRules`)
  - **Audit Logging:** System-wide immutable security audit trail (`AuditLogs`)
- **Migration Engine:** Managed through 20 standard EF Core migrations in `Infrastructure/Persistence/Migrations/` targeting PostgreSQL.

### B. `MediStockDbContext`
- **Location:** `backend/src/MediStock.Api/Data/MediStockDbContext.cs`
- **Base Class:** `DbContext`
- **Domain Responsibilities:**
  - **Stock Redistribution & Transfer Logistics:** Inter-facility transfer requests, item lines, dispatch status (Pending, Reserved, InTransit, Delivered, Rejected), transport modes, ETA tracking (`TransferRequests`, `TransferRequestItems`, `CandidateFacilities`)
  - **Real-Time Notification Pipeline:** Unread/read status, event dispatching, SignalR channel alerts (`Notifications`)
- **Migration & Seeding Engine:** Schema auto-created / seeded via `DbInitializer.cs` leveraging PostgreSQL relational constraints.

---

## 2. Structural Analysis & Data Integrity

| Dimension | `ApplicationDbContext` | `MediStockDbContext` | Shared / Cross-Boundary |
| :--- | :--- | :--- | :--- |
| **Primary Keys** | `Guid` (UUIDv4) | `Guid` (UUIDv4) | Compatible UUID format |
| **Connection String** | `DefaultConnection` | `DefaultConnection` | Same PostgreSQL instance |
| **Schema Name** | `public` | `public` | Shared relational database |
| **Foreign Keys** | Internal strong FKs | Internal strong FKs | Logical UUID references across boundaries |
| **Concurrency** | RowVersion / ConcurrencyToken | EF Optimistic Locking | Standard isolation |

---

## 3. Rationale for Maintaining Domain Separation

1. **Bounded Context Autonomy (DDD Pattern):**
   - In healthcare logistics, core clinical ERP (stock balance, regulatory procurement, batch expiry) operates on strict transactional consistency and legal audit requirements.
   - Redistribution and live transit telemetry operate on high-frequency status transitions, real-time vehicle dispatch, and fast pub/sub notifications.
   - Separating these models avoids God-context bloat and allows independent query profiling.

2. **Zero-Downtime / Risk Mitigation:**
   - `ApplicationDbContext` possesses 20 carefully ordered historical EF migrations.
   - Attempting a mechanical unification into a single context during a rebrand introduces migration collision risks, foreign key circular dependencies, and potential data loss on live production schemas.

3. **Roadmap to Microservices / Modular Monolith:**
   - Keeping the redistribution and logistics models in `MediStockDbContext` preserves a clean seam if the logistics service is later decoupled into an independent microservice or serverless event worker.

---

## 4. Operational Best Practices

- **Transactions across contexts:** When a transfer completes and affects core inventory balances, services must use coordinated unit-of-work patterns or idempotent domain event handlers rather than raw cross-context transactions.
- **Dependency Injection:** Both contexts are registered with scoped lifetimes in `Program.cs`. Services inject only the context necessary for their operational slice.
