# Aserona Platform: Incident Response Runbook

## 1. Incident Classification

| Severity | Description | Target Response | Target Resolution | Escalation Path |
| :--- | :--- | :--- | :--- | :--- |
| **P1 - Critical** | Platform outage, database unavailable, cold-chain excursion alert dispatch failure, tenant data cross-contamination | $\le 15\text{ mins}$ | $\le 2\text{ hours}$ | Lead Architect, Platform Security Officer |
| **P2 - High** | Agent service down (fallback active), SignalR live tracking failure, background sweep delay $> 30\text{m}$ | $\le 30\text{ mins}$ | $\le 6\text{ hours}$ | On-call Engineer, Service Owner |
| **P3 - Medium** | Non-critical UI glitch, degraded route optimization latency, non-blocking telemetry warnings | $\le 4\text{ hours}$ | $\le 24\text{ hours}$ | Core Engineering Team |
| **P4 - Low** | Minor cosmetic styling issue, documentation clarification | $\le 24\text{ hours}$ | Next Sprint | Standard Issue Backlog |

---

## 2. Standard Triage Procedure

```
[Trigger Alert / Report]
          │
          ▼
1. Confirm Impact & Assign Severity (P1-P4)
          │
          ▼
2. Establish Incident Swarm & Log Correlation ID
          │
          ▼
3. Containment (Circuit breaker trip / Traffic reroute / Fallback activation)
          │
          ▼
4. Root Cause Analysis (Inspect structured logs using CorrelationId)
          │
          ▼
5. Remediation & Smoke Validation (Hotfix or Rollback)
          │
          ▼
6. Post-Mortem & Architecture Improvement Action Items
```

---

## 3. Incident Playbooks

### Playbook A: PostgreSQL Outage or Connection Pool Exhaustion
1. Verify database liveness via `/health/ready`.
2. Inspect active connections:
   ```sql
   SELECT count(*), state FROM pg_stat_activity GROUP BY state;
   ```
3. Terminate runaway idle-in-transaction connections:
   ```sql
   SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE state = 'idle in transaction' AND state_change < now() - INTERVAL '5 minutes';
   ```
4. If cluster is unrecoverable, initiate Disaster Recovery restore procedure from latest WAL snapshot.

### Playbook B: AI Agent Service Degradation or Outage
1. Backend activates deterministic fallback automatically when `AgentServiceClient.IsHealthyAsync` fails.
2. Web UI displays plain-text assistance and conventional inventory tables without interruption to operational capabilities.
3. Restart agent service container:
   ```bash
   docker restart aserona-prod-agent-service
   ```
4. Inspect container logs for model provider API rate limits or timeout errors.

