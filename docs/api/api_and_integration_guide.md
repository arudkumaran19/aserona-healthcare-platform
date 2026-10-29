# Aserona Platform: API & Integration Guide
## Complete Authoritative REST Endpoints, SignalR Events & Agent Protocol Specifications

**Document Version:** 1.0.0 (Release Candidate)  
**System:** Aserona Healthcare Supply Coordination Platform  
**Target Release:** Controlled Release & Academic Demonstration  
**Author:** Lead API Architect & Integration Engineer  

---

### 1. Authentication & Security Architecture

All REST endpoints and SignalR hubs (except explicit public endpoints `/health` and `/api/auth/login`) require Bearer token authentication via JSON Web Tokens (JWT).

#### 1.1 Token Generation (`POST /api/auth/login`)
- **Request Payload:**
  ```json
  {
    "email": "manager@aserona.com",
    "password": "Password123!"
  }
  ```
- **Success Response (HTTP 200 OK):**
  ```json
  {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "d8e3b2c1-...",
    "expiresAt": "2026-10-29T10:30:00Z",
    "user": {
      "id": "b1000000-0000-0000-0000-000000000001",
      "email": "manager@aserona.com",
      "fullName": "Hospital Logistics Manager",
      "roles": ["Manager"],
      "facilityId": "b1000000-0000-0000-0000-000000000002"
    }
  }
  ```
- **JWT Claims:**
  - `sub`: User UUID
  - `email`: User email address
  - `role`: Role assignment (`Admin`, `Manager`, `Pharmacist`, `LogisticsOfficer`)
  - `facility_id`: Scoped hospital/facility UUID
  - `iss`: `Aserona.Api`
  - `aud`: `Aserona.Client`

---

### 2. Standardized Response & Error Contracts

All API endpoints return standardized envelope contracts.

#### 2.1 Success Response (`ApiResponse<T>`)
```json
{
  "success": true,
  "message": "Operation completed successfully.",
  "data": { ... },
  "errors": []
}
```

#### 2.2 Error Response (`ErrorResponse`)
```json
{
  "message": "Delivery was already completed.",
  "code": "DELIVERY_ALREADY_COMPLETED",
  "errors": [
    "A completed delivery cannot change status."
  ]
}
```

#### Standard HTTP Status Codes:
- `200 OK`: Request succeeded.
- `201 Created`: Resource successfully created.
- `400 Bad Request`: Payload validation failed or invalid state transition.
- `401 Unauthorized`: Missing, expired, or invalid JWT token.
- `403 Forbidden`: Authenticated user lacks required role or facility scope.
- `404 Not Found`: Target resource does not exist.
- `409 Conflict`: Concurrency conflict or duplicate operation rejected (idempotency enforcement).

---

### 3. Unified Delivery & Tracking API

Both procurement orders and redistribution transfers use the shared delivery endpoints.

| Method | Endpoint | Authorized Roles | Description |
|---|---|---|---|
| `GET` | `/api/deliveries` | All Authenticated | List deliveries with pagination, search, status, and source filtering |
| `GET` | `/api/deliveries/{id}` | All Authenticated | Get full delivery details including route polyline and telemetry |
| `POST` | `/api/deliveries/purchase-orders/{poId}` | `Admin`, `Manager` | Create or retrieve delivery for approved Purchase Order (Idempotent) |
| `POST` | `/api/deliveries/transfers/{trId}` | `Admin`, `Manager`, `LogisticsOfficer` | Create or retrieve delivery for approved Transfer Request (Idempotent) |
| `GET` | `/api/deliveries/{id}/route` | All Authenticated | Calculate or retrieve OpenRouteService road polyline and distance |
| `POST` | `/api/deliveries/{id}/dispatch` | `Manager`, `LogisticsOfficer` | Mark delivery as dispatched (`Pending` -> `Dispatched`) |
| `POST` | `/api/deliveries/{id}/location` | `LogisticsOfficer`, `Admin` | Post live GPS telemetry; transitions delivery to `InTransit` |
| `POST` | `/api/deliveries/{id}/deliver` | `Manager`, `Pharmacist` | Complete delivery, record batch, and adjust inventory (Idempotent) |
| `POST` | `/api/deliveries/{id}/cancel` | `Admin`, `Manager` | Cancel delivery with mandatory reason |

#### 3.1 Telemetry Update (`POST /api/deliveries/{id}/location`)
- **Request Payload:**
  ```json
  {
    "latitude": 6.9271,
    "longitude": 79.8612,
    "speed": 42.5,
    "heading": 180.0
  }
  ```
- **Validation Rules:** Latitude must be in range `[-90, 90]`, Longitude in `[-180, 180]`.
- **Side Effect:** Automatically broadcasts `DeliveryLocationUpdated` over SignalR and transitions status to `InTransit`.

#### 3.2 Delivery Completion (`POST /api/deliveries/{id}/deliver`)
- **Request Payload:**
  ```json
  {
    "receivedItems": [
      {
        "medicineId": "c1000000-0000-0000-0000-000000000001",
        "batchNumber": "BATCH-2026-A",
        "quantity": 100,
        "expiryDateUtc": "2027-12-31T00:00:00Z"
      }
    ],
    "notes": "Verified against physical delivery docket"
  }
  ```
- **Idempotency Guarantee:** If the delivery is already marked `Delivered`, the endpoint returns HTTP 409 Conflict. Inventory cannot be credited twice.

---

### 4. Procurement Subsystem API

| Method | Endpoint | Authorized Roles | Description |
|---|---|---|---|
| `GET` | `/api/purchase-orders` | All Authenticated | List purchase orders with status filtering |
| `POST` | `/api/purchase-orders` | `Admin`, `Manager` | Create a new purchase order draft |
| `POST` | `/api/purchase-orders/{id}/approve` | `Manager` | Dual-signature approval for purchase orders |
| `POST` | `/api/purchase-orders/{id}/cancel` | `Admin`, `Manager` | Cancel pending purchase order |

---

### 5. Redistribution Subsystem API

| Method | Endpoint | Authorized Roles | Description |
|---|---|---|---|
| `GET` | `/api/transfers` | All Authenticated | List transfers with status, facility, and pagination filters |
| `POST` | `/api/transfers` | `Admin`, `Manager` | Create draft transfer request |
| `POST` | `/api/transfers/{id}/request` | `Manager` | Submit transfer request for approval |
| `POST` | `/api/transfers/{id}/reserve` | `Manager`, `Pharmacist` | Reserve allocated stock at donor facility (`Approved` -> `Reserved`) |
| `POST` | `/api/transfers/{id}/dispatch` | `Manager`, `LogisticsOfficer` | Dispatch transfer to road courier (`Reserved` -> `Dispatched`) |
| `POST` | `/api/transfers/{id}/receive` | `Manager`, `Pharmacist` | Receive transfer, verify items, and increment destination stock (Idempotent) |
| `GET` | `/api/transfers/{id}/candidates`| All Authenticated | Rank donor hospital candidates by surplus stock, distance, and expiry |
| `GET` | `/api/transfers/{id}/route` | All Authenticated | Retrieve route and road distance between donor and recipient hospitals |

---

### 6. Real-Time SignalR Tracking Protocol

#### Hub Endpoint: `/hubs/transfers`

#### Connection Establishment:
Web and mobile clients establish a WebSocket connection passing the JWT token:
```typescript
const connection = new HubConnectionBuilder()
  .withUrl("http://localhost:5050/hubs/transfers", {
    accessTokenFactory: () => authStore.token
  })
  .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
  .build();
```

#### Client Invocation Methods:
- `JoinTransferGroup(string transferId)`: Subscribe to updates for a specific transfer.
- `LeaveTransferGroup(string transferId)`: Unsubscribe from transfer updates.
- `JoinFacilityGroup(string facilityId)`: Subscribe to facility-wide logistics events.

#### Server Broadcast Events:
1. `DeliveryLocationUpdated`: Fired whenever a courier posts GPS telemetry.
   ```json
   {
     "deliveryId": "57349afc-...",
     "latitude": 6.9271,
     "longitude": 79.8612,
     "speed": 42.5,
     "heading": 180.0,
     "updatedAt": "2026-10-29T02:52:43Z"
   }
   ```
2. `DeliveryStatusChanged`: Fired whenever status transitions (`Dispatched`, `InTransit`, `Delivered`, `Cancelled`).
3. `TransferStatusChanged`: Fired whenever a transfer request lifecycle state changes.

---

### 7. Internal AI Agent Service Gateway

Communication between ASP.NET Core and the Python FastAPI agent service uses an internal mutual bearer token.

- **Gateway URL:** `http://127.0.0.1:8000/api/v1/coordinator/execute`
- **Headers:**
  - `Content-Type: application/json`
  - `X-Internal-Token: aserona-internal-agent-token-2026`
- **Request Schema:**
  ```json
  {
    "objective": "Evaluate supply options for Paracetamol 500mg at General Hospital Colombo",
    "facilityId": "b1000000-0000-0000-0000-000000000002",
    "userRole": "Manager",
    "userId": "b1000000-0000-0000-0000-000000000001",
    "context": {}
  }
  ```
- **Response Schema:**
  ```json
  {
    "taskId": "task-8f92a10c",
    "status": "COMPLETED",
    "summary": "Identified 2 candidate supplying hospitals with 450 units surplus.",
    "specialistOutputs": {
      "demand": { ... },
      "inventory": { ... },
      "redistribution": { ... }
    },
    "requiresApproval": false,
    "actions": []
  }
  ```
