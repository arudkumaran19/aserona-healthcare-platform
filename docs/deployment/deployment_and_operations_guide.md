# Aserona Platform: Deployment & Operations Guide
## Containerized Topologies, Secrets Management, Operational Probes & Disaster Recovery

**Document Version:** 1.0.0 (Release Candidate)  
**System:** Aserona Healthcare Supply Coordination Platform  
**Target Release:** Controlled Release & Academic Demonstration  
**Author:** DevOps & Security Operations Lead  

---

### 1. Release Architecture & Container Topology

The Aserona platform is engineered as a container-ready multi-service system specified in `compose.yaml`:

```
+-----------------------------------------------------------------------------------------+
|                                    DOCKER NETWORK                                       |
|                                                                                         |
|   +-------------------+      +-------------------+      +--------------------------+    |
|   |   aserona-web     |      |  aserona-backend  |      |   aserona-agent-service  |    |
|   |  Port: 5173:80    |      |  Port: 5050:5050  |      |      Port: 8000:8000     |    |
|   |  (Nginx / Vite)   |----->|  (ASP.NET Core 8) |<---->|    (FastAPI / Python)    |    |
|   +-------------------+      +---------+---------+      +--------------------------+    |
|                                        |                                                |
|                                        v                                                |
|                              +-------------------+                                      |
|                              |  aserona-postgres |                                      |
|                              |  Port: 5430:5432  |                                      |
|                              |  (PostgreSQL 17)  |                                      |
|                              +-------------------+                                      |
|                                                                                         |
+-----------------------------------------------------------------------------------------+
```

---

### 2. Environment Variables & Secret Handling

#### 2.1 Security & Secret Isolation Rules
- **No Secrets in Source Control:** `.env` and all `.env.*` files (except the template `.env.example`) are strictly ignored in `.gitignore`.
- **Public vs Private Variables:**
  - Client web builds only receive variables prefixed with `VITE_` (e.g. `VITE_API_URL`).
  - Database passwords, JWT signing keys, and agent tokens are never packaged into client code.
- **Internal Service Isolation:** The backend and AI agent service authenticate mutually using `AGENT_SERVICE_TOKEN` (`X-Internal-Token`). External callers cannot bypass the backend.

#### 2.2 Core Environment Variables Matrix

| Variable Name | Required | Default / Staging Value | Purpose |
|---|---|---|---|
| `POSTGRES_DB` | Yes | `aserona` | Database name |
| `POSTGRES_USER` | Yes | `aserona` | PostgreSQL username |
| `POSTGRES_PASSWORD` | Yes | `aserona_dev_password` | PostgreSQL master password |
| `POSTGRES_PORT` | Yes | `5430` | Host port mapping |
| `DATABASE_CONNECTION_STRING`| Yes | `Host=localhost;Port=5430;Database=aserona...` | EF Core database connection string |
| `API_BASE_URL` | Yes | `http://localhost:5050` | ASP.NET Core API public endpoint |
| `AGENT_SERVICE_URL` | Yes | `http://127.0.0.1:8000` | AI Agent Service internal endpoint |
| `AGENT_SERVICE_TOKEN` | Yes | `aserona-internal-agent-token-2026` | Shared internal mutual auth token |
| `JWT_ISSUER` | Yes | `Aserona.Api` | Token issuing authority |
| `JWT_AUDIENCE` | Yes | `Aserona.Client` | Intended token recipient |
| `JWT_SIGNING_KEY` | Yes | Base64-encoded 512-bit key | HMAC-SHA256 signature secret |
| `OPENROUTESERVICE_API_KEY` | Optional | OpenRouteService API Key | Live road routing (Haversine fallback if absent) |
| `LLM_PROVIDER` | Yes | `gemini` (or `mock` for tests) | Active LLM driver (`gemini`, `ollama`, `mock`) |
| `GEMINI_API_KEY` | Optional | Primary Google AI Studio Key | Primary LLM inference provider |
| `GEMINI_API_KEY_SECONDARY`| Optional | Secondary Google AI Studio Key | Fallback on 429 quota exhaustion |

---

### 3. Startup Order & Dependency Health Probes

To ensure zero race conditions on initial boot, the startup sequence follows strict health dependencies:

```mermaid
graph TD
    P[1. PostgreSQL Database Container] -->|Healthcheck: pg_isready -U aserona| B[2. ASP.NET Core Backend]
    B -->|Healthcheck: GET http://localhost:5050/health| A[3. FastAPI Agent Service]
    B --> W[4. React Web Frontend]
```

#### Health Probes:
- **Backend API:** `GET http://localhost:5050/health` -> Returns `200 OK` `{"status":"ok"}` when the application and database connectivity are healthy.
- **Agent Service:** `GET http://127.0.0.1:8000/health` -> Returns `200 OK` `{"status":"healthy","service":"aserona-agent-service","version":"1.0.0"}`.
- **Postgres Engine:** `pg_isready -U aserona -h localhost -p 5430` -> Returns exit code `0`.

---

### 4. Logging, Audit & Observability

1. **Structured Application Logging:**
   - ASP.NET Core utilizes Microsoft.Extensions.Logging / Serilog writing structured JSON events with timestamps, correlation IDs, and HTTP status codes.
   - PII and raw authentication credentials (passwords, JWT tokens) are excluded from log statements.
2. **Authoritative System Audit Trail (`SystemAuditLogs`):**
   - Every status mutation (PO approval, transfer dispatch, GPS telemetry update, stock receipt) generates an immutable database record via `ISystemAuditService`.
   - Fields captured: `Action`, `ResourceType`, `ResourceId`, `Outcome`, `BeforeState`, `AfterState`, `ActorId`, `Details`, `TimestampUtc`.

---

### 5. Backup, Disaster Recovery & Rollback Procedures

#### 5.1 Database Backup Procedure
To generate a point-in-time SQL snapshot of the PostgreSQL database:
```powershell
docker exec -t aserona-postgres pg_dump -U aserona -d aserona --clean --if-exists > backup_aserona_$(Get-Date -Format 'yyyyMMdd_HHmmss').sql
```

#### 5.2 Database Restore Procedure
To restore from an existing SQL snapshot on a clean or restored container:
```powershell
Get-Content backup_aserona_YYYYMMDD_HHMMSS.sql | docker exec -i aserona-postgres psql -U aserona -d aserona
```

#### 5.3 Service Rollback Procedure
If a deployment defect is detected:
1. Revert container image tags in `compose.yaml` to the prior verified release commit.
2. Restart services using `docker compose up -d --force-recreate`.
3. Validate operational health via `GET /health` endpoints.

---

### 6. Production-Readiness Checklist

This checklist separates **implemented controls** from **recommended future production hardening**:

#### Implemented Controls:
- [x] Engine-level database check constraint `CK_Deliveries_ValidSource` active.
- [x] Partial unique active indexes `IX_Deliveries_PurchaseOrderId_Active` and `IX_Deliveries_TransferRequestId_Active` active.
- [x] Stateless JWT authentication with role-based and facility-scoped authorization.
- [x] SignalR hub negotiation protected with `[Authorize]`.
- [x] Real-time OpenRouteService integration with automatic, non-blocking Haversine fallback.
- [x] Idempotency enforcement on procurement delivery and redistribution transfer receipts.
- [x] Layered input guardrails (`InputGuard`) with prompt injection defense and non-clinical boundary checks.
- [x] Multi-tier LLM fallback (Primary Gemini -> Secondary -> Tertiary -> Ollama -> Mock).
- [x] Monorepo automated test suite passing (1,258 tests verified, 0 failures).

#### Recommended Future Operational Hardening (Post-Release Scope):
- [ ] Automated continuous database snapshot replication to offsite cloud object storage (e.g. AWS S3 / Cloudflare R2).
- [ ] Centralized APM metrics collector and alerting (e.g. Prometheus + Grafana).
- [ ] External automated TLS / SSL certificate lifecycle renewal (e.g. Let's Encrypt / Certbot).
- [ ] Production ingress WAF and DDoS mitigation (e.g. Cloudflare Enterprise).
