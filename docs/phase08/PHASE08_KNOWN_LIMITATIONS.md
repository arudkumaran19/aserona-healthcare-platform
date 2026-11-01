# Aserona Platform  -  Phase 08 Known Limitations & Simulation Demarcation
## Operational Boundaries, Vendor Hardware Constraints & Production Recommendations

**Phase:** 08  
**Classification:** Engineering Transparency & Technical Governance  

---

## 1. Demarcation Between Automated Simulations and Vendor Hardware

In accordance with strict enterprise governance rules:

1. **Simulated Protocols vs. Physical Silicon:**
   - **Status:** All Android Broadcast Intent bridges (`MainActivity.kt`), EventChannel serialization, GS1 DataMatrix parsers, and GATT byte-decoding algorithms have been verified using automated Flutter unit and integration test fixtures.
   - **Limitation:** Physical laser optics (Zebra SE4710/SE4850, Honeywell N6703) and physical RF BLE hardware (Sensitech / InTemp hardware tags) require on-premise commissioning with physical devices. Physical battery drain under continuous BLE polling was not measured on physical devices during automated builds.
2. **Offline Local Storage Capacity:**
   - **Status:** The offline queue utilizes persistent local key-value storage.
   - **Limitation:** While optimized for up to several thousand queued receiving and dispatch operations, extremely large catalog syncs (> 100,000 product line items) should leverage the planned SQLite full-database mirror rather than local key-value persistence.
3. **Bluetooth Background Scanning on iOS:**
   - **Status:** Android background scanning is supported via native services.
   - **Limitation:** iOS restricts un-entitled background BLE scanning unless configured with explicit `bluetooth-central` background modes in `Info.plist` and paired with devices advertising specific service UUIDs.
4. **Idempotency Cache Eviction Window:**
   - **Status:** Backend idempotency is backed by `IMemoryCache` with a 24-hour sliding expiration window.
   - **Limitation:** In a multi-pod Kubernetes cluster deployment, memory caching is per-instance. Production multi-node deployments must back `IdempotencyMiddleware` with a shared distributed Redis cache (`IDistributedCache`) to guarantee cross-pod replay prevention.

---

## 2. Recommended Next Steps for Staged Warehouse Commissioning

1. Conduct physical barcode optical validation across varying package finishes (glossy blister packs, curved vials, shrink-wrapped pallets).
2. Measure battery degradation over an 8-hour continuous shift on Zebra TC52 handhelds with BLE scanning active.
3. Replace in-memory idempotency cache provider with Redis in distributed production clusters.

