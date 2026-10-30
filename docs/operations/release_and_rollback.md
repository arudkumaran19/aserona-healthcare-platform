# Aserona Platform: Release, Blue-Green Deployment & Rollback Runbook

## 1. Release Strategy: Blue-Green / Rolling Deployment

To prevent operational downtime in critical hospital logistics, deployments utilize blue-green or zero-downtime rolling container updates.

```
Incoming Traffic (Ingress / ALB)
       │
       ├─────────────────────► Active (Blue - v1.0.5) [100% Traffic]
       │
       └─ [Drain & Cutover] ──► Target (Green - v1.0.6) [Health check passing]
```

---

## 2. Release Execution Workflow

1. **Tag Release in Git:**
   ```bash
   git tag -a v1.0.6 -m "Release v1.0.6: Phase 06 Hardening & Resilience"
   ```
2. **Build and Tag Immutable Container Images:**
   ```bash
   docker build -t aserona/backend:v1.0.6 -f backend/Dockerfile .
   docker build -t aserona/agent-service:v1.0.6 -f agent-service/Dockerfile ./agent-service
   docker build -t aserona/web:v1.0.6 -f web/Dockerfile ./web
   ```
3. **Deploy Target Green Stack:**
   Spin up Green containers alongside Blue.
4. **Automated Smoke Test Verification:**
   Verify `/health` and `/health/ready` on Green stack before routing live traffic.
5. **Traffic Cutover:**
   Switch Ingress target from Blue to Green.
6. **Observation Window (15 Minutes):**
   Monitor HTTP 5xx error rates, response latencies, and agent invocation timeouts.
7. **Decommission Blue Stack:**
   Once stable, terminate Blue containers.

---

## 3. Immediate Rollback Procedure

If critical errors occur during the observation window, execute immediate rollback:

### Step 1: Traffic Reroute
Immediately switch the reverse proxy / ingress routing back to the previous Blue container target:
```bash
# Example Docker Compose rollback
docker compose -f compose.prod.yaml down
docker compose -f compose.prod.yaml up -d --build --force-recreate
```

### Step 2: Database Migration Reversal (If Applicable)
If a database migration caused the failure:
```bash
# Check current migration status
dotnet ef database update <PreviousMigrationName> --project backend/src/Aserona.Api/Aserona.Api.csproj
```
> [!WARNING]
> Irreversible migrations (e.g. dropping columns or destructive table reshapes) must never be used in production releases. Always prefer additive, expand-and-contract migrations.

