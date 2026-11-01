# Aserona Platform  -  Offline Synchronization Engine Guide
## FIFO Queue Semantics, Idempotency Middleware & Conflict Resolution

**Phase:** 08  
**Classification:** Enterprise Edge Architecture  
**Target Environments:** Rural Clinics, Deep Warehouse Basements, Transit Blackouts  

---

## 1. Offline Architectural Principles

Healthcare supply operations cannot cease when cellular connectivity is lost. However, offline capabilities must never compromise data integrity or bypass central controls.

```mermaid
flowchart TD
    subgraph MobileDevice["Mobile Edge Device"]
        UI["Warehouse / Field UI Screen"]
        Coord["SyncCoordinator\n(mobile/lib/core/offline/services)"]
        Store["OfflineQueueStorage\n(Durable Local Storage)"]
        Client["ApiClient (HTTP Client)"]
        
        UI -->|Perform receiving / delivery / quarantine| Coord
        Coord -->|Persist before dispatch| Store
        Store -.->|FIFO Order| Coord
        Coord -->|Check Online & Send Request| Client
    end

    subgraph BackendSystem["Authoritative Backend (ASP.NET Core)"]
        MW["IdempotencyMiddleware\n(backend/src/Aserona.Api/Middleware)"]
        MemCache[(IMemoryCache 24h)]
        Ctlr["Authoritative Controllers"]
        DB[(PostgreSQL)]

        Client -->|HTTPS + X-Idempotency-Key| MW
        MW -->|Key Seen? Return Cached| Client
        MW -->|Key New? Forward| Ctlr
        Ctlr --> DB
        Ctlr -->|Response| MW
        MW -->|Cache 200/201/204| MemCache
    end
```

---

## 2. Local Queue Data Model

Each offline mutation is encapsulated as an `OfflineOperation` (`mobile/lib/core/offline/models/offline_operation.dart`):

```json
{
  "id": "e3b0c442-98fc-1c14-9afb-4c72a0c3b0d2",
  "operationType": "asn_receiving",
  "endpoint": "/api/v1/inventory/receiving",
  "httpMethod": "POST",
  "payload": {
    "asnId": "asn-7749",
    "receivedItems": [
      {
        "gtin": "07046261398572",
        "batchNumber": "LOT-9921",
        "quantity": 50
      }
    ]
  },
  "queuedAt": "2026-10-30T19:45:00.000Z",
  "status": "pending",
  "retryCount": 0,
  "idempotencyKey": "e3b0c442-98fc-1c14-9afb-4c72a0c3b0d2"
}
```

### Supported Status Transitions
- `pending` $\rightarrow$ `inProgress` $\rightarrow$ `completed`
- `inProgress` $\rightarrow$ `failed` (transient network error, retryable up to 5 times)
- `inProgress` $\rightarrow$ `conflict` (HTTP 409 returned by backend; execution halted for manual review)

---

## 3. Backend Idempotency Middleware

The backend registers `IdempotencyMiddleware.cs` in the ASP.NET Core pipeline before routing:

1. **Header Inspection:**
   Inspects incoming mutating requests (`POST`, `PUT`, `PATCH`) for the presence of the `X-Idempotency-Key` header.
2. **Safe Read & Hash:**
   Enables request body buffering (`context.Request.EnableBuffering()`) and computes a composite key combining the header with the HTTP path:
   $$\text{CacheKey} = \text{"idempotency:"} + \text{headerKey} + \text{":"} + \text{path}$$
3. **Replay Detection:**
   If the key exists in memory cache:
   - Intercepts execution without reaching the controller or database.
   - Restores the cached HTTP status code and response body.
   - Appends header `X-Idempotency-Replay: true`.
4. **Execution & Caching:**
   If new, captures the downstream response. On success ($200 \le \text{StatusCode} < 300$), caches the response for a 24-hour sliding window.

---

## 4. Conflict Handling & No Last-Write-Wins Invariant

If a mobile device queues an operation while offline, and the underlying entity changed upstream prior to synchronization:

- **Example:** Device A receives an ASN while offline. Meanwhile, Dispatch Administrator cancelled the ASN on the web portal.
- **Backend Response:** Central API rejects the mutation and returns `HTTP 409 Conflict` with error details:
  ```json
  {
    "code": "ASN_ALREADY_CANCELLED",
    "message": "ASN asn-7749 was cancelled at 19:40 UTC and cannot be received."
  }
  ```
- **Sync Engine Behavior:**
  - `SyncCoordinator` marks the operation status as `SyncStatus.conflict`.
  - Captures `errorMessage` and preserves the raw payload for audit inspection.
  - Halts automatic retry of this specific item.
  - The `OfflineSyncStatusBar` in Flutter displays a warning pill: *"1 conflict requires attention"*.
  - **Invariant:** The system **never** applies "last-write-wins" to overwrite authoritative medical stock state.

