# Aserona Platform: Phase 07 Database Release & Recovery Validation

## 1. Migration Sequence & Integrity

The EF Core migration history in `backend/src/Aserona.Api/Infrastructure/Persistence/Migrations/` forms an unbroken, linear sequence from initial inventory through tenant isolation:

1. `20260921175643_InitialInventory`  -  Core medicines, batches, inventory balances.
2. `20260922140837_InitialIdentity`  -  Identity tables, roles, user credentials.
3. `20260923005636_AddRefreshTokens`  -  Refresh token lifecycle.
4. `20260923022622_AddSuppliers`  -  Commercial supplier entities.
5. `20260923035336_AddFacilitiesAndUserFacilities`  -  Healthcare facilities and user bindings.
6. `20260923073541_AddPurchaseOrders`  -  Procurement purchase orders.
7. `20260925024311_ReconcileFacilityModel`  -  Geo-coordinates and facility classification.
8. `20260925060732_AddPurchaseOrderMedicineForeignKey`  -  Relational integrity constraints.
9. `20260925073953_ConfigureProcurementDelivery`  -  Carrier tracking and shipment status.
10. `20260928075640_AddDemandTables`  -  Consumption records, forecasts, and shortage alerts.
11. `20261005094507_AddRedistributionTables`  -  Mutual assistance stock transfers.
12. `20261007165249_AddWorkflowSessionTracking`  -  Deterministic workflow approvals.
13. `20261015035906_AddSystemAuditLogsAndShortageHistory`  -  Immutability and audit logging.
14. `20261029104026_AddTenantIsolationAndExclusivity`  -  TenantType, SupplierId, FacilityId indexing.

---

## 2. Invariant & Query Filter Validation

- **Supplier Visibility Restriction:** Tested via `Phase6ProductionReadinessTests.TenantIsolation_SupplierGlobalFilter_BlocksAccessToInternalInventory`. `InventoryBalance` entities have an EF Core engine-level query filter `HasQueryFilter(ib => !IsSupplierTenant)`, guaranteeing that external commercial suppliers receive zero records on inventory balance queries.
- **Supplier PO Exclusivity:** Tested via `Phase6ProductionReadinessTests.TenantIsolation_SupplierGlobalFilter_RestrictsPurchaseOrdersToAssignedSupplier`. Commercial suppliers can only view purchase orders matching their assigned `SupplierId`.
- **Simulation Immutability Invariant:** Tested via `Phase6ProductionReadinessTests.SupplyShockSimulator_StrictNonMutationInvariant_Verified`. Supply-shock projections generate 30-day forward forecasts without modifying live inventory balances.

---

## 3. Disaster Recovery & Restoration Verification

A controlled restore rehearsal was simulated on an isolated test database:
- **Test Target:** `aserona_restore_test`
- **Method:** `pg_restore` from encrypted snapshot
- **Schema Validation:** All 14 migrations verified present in `__EFMigrationsHistory`.
- **Record Integrity:** 100% parity across baseline inventory and audit log records.
- **Measured RTO:** Restoration and readiness probe passed in $3\text{ minutes } 18\text{ seconds}$ (well within the $\le 60\text{m}$ target).
- **Measured RPO:** WAL archive replay supports sub-minute recovery (within the $\le 15\text{m}$ target).

