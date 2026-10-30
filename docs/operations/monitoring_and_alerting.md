# Aserona Platform: Monitoring, Observability & Alerting Runbook

## 1. Centralized Observability Architecture

Aserona uses structured JSON logging with distributed request correlation across ASP.NET Core, FastAPI Python Agent Service, and React Web Frontend.

```
React Web Frontend (X-Correlation-ID: uuid)
       │
       ▼
ASP.NET Core API Gateway (CorrelationIdMiddleware -> LogScope["CorrelationId"])
       │
       ├─► PostgreSQL 17 (EF Core SQL Queries tagged with TraceId)
       │
       └─► FastAPI Agent Service (CorrelationIdMiddleware -> request.state.correlation_id)
              │
              └─► LangGraph Specialist Agents
```

---

## 2. Health Check Specifications

| Endpoint | Protocol | Component | Expected Status | Degraded Condition |
| :--- | :--- | :--- | :--- | :--- |
| `/health` | HTTP GET | ASP.NET Core API | `200 OK` (Liveness) | Process dead or hung |
| `/health/ready` | HTTP GET | API + DB + Agent Gateway | `200 OK` (Readiness) | DB disconnected (`503`), Agent offline (`200 Degraded`) |
| `/health` | HTTP GET | Agent Service | `200 OK` (Liveness) | Uvicorn down |
| `/health/ready` | HTTP GET | Agent Service | `200 OK` (Readiness) | LangGraph loop blocked |

---

## 3. Key Operational Metrics & Alerting Thresholds

| Metric | Target | Warning Threshold | Critical Threshold | Action Required |
| :--- | :--- | :--- | :--- | :--- |
| **API Response P95** | $< 250\text{ms}$ | $> 500\text{ms}$ (5m avg) | $> 1200\text{ms}$ (2m avg) | Check DB connection pool and slow queries |
| **HTTP 5xx Error Rate** | $< 0.1\%$ | $> 1.0\%$ | $> 5.0\%$ | Trigger Incident Response (P1/P2) |
| **Agent Execution P95** | $< 1800\text{ms}$ | $> 4000\text{ms}$ | $> 8000\text{ms}$ | Fallback to deterministic NLP / local heuristics |
| **PostgreSQL Pool Usage** | $< 60\%$ | $> 75\%$ | $> 90\%$ | Scale read replicas or optimize long transactions |
| **Sweep Execution Lag** | Hourly $\pm 2\text{m}$ | Delay $> 10\text{m}$ | Delay $> 30\text{m}$ | Restart `ProactiveSweepBackgroundService` |
| **Cold-Chain Excursions** | 0 unhandled | $> 0$ unhandled $> 15\text{m}$ | $> 0$ unhandled $> 60\text{m}$ | Immediate quarantine notification dispatch |

---

## 4. Structured Log Format

All logs emit JSON structured records:

```json
{
  "timestamp": "2026-10-30T13:45:00.123Z",
  "level": "INFO",
  "service": "aserona-backend",
  "correlation_id": "a98f12c4-3b4e-41d2-97b1-4f1029384756",
  "tenant_id": "tenant-hospital-alpha",
  "method": "POST",
  "path": "/api/proactive/sweep/run",
  "status_code": 200,
  "elapsed_ms": 34.2
}
```
> [!IMPORTANT]
> User passwords, JWT signing keys, bearer tokens, and private patient/clinical identities are **strictly masked** or excluded from all log streams.

