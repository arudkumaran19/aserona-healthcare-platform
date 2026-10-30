# Aserona Platform: Production Deployment Runbook

## 1. Overview & Architecture

The Aserona Healthcare Supply Coordination Platform is a multi-tier, multi-tenant application designed for deployment across enterprise healthcare cloud environments (e.g., Azure Container Apps, AWS ECS, or Render for controlled staging).

```
                      +-----------------------------+
                      |       Public Internet       |
                      +-----------------------------+
                                     |
                                     v
                      +-----------------------------+
                      | Cloud Ingress / TLS (HTTPS) |
                      +-----------------------------+
                                     |
        +----------------------------+----------------------------+
        |                                                         |
        v                                                         v
+---------------+                                         +---------------+
| React Web     |                                         | ASP.NET Core  |
| Frontend      |                                         | API Gateway   |
| (Nginx 80)    |                                         | (Kestrel 5050)|
+---------------+                                         +---------------+
                                                                  |
                                       +--------------------------+--------------------------+
                                       | (Internal Virtual Net)                              | (Internal Virtual Net)
                                       v                                                     v
                            +-----------------------+                             +-----------------------+
                            | Python Agent Service  |                             | PostgreSQL 17 DB      |
                            | (Uvicorn / FastAPI)   |                             | (Port 5432)           |
                            +-----------------------+                             +-----------------------+
```

---

## 2. Infrastructure Components & Ports

| Component | Technology | Internal Port | External Port | Exposure |
| :--- | :--- | :--- | :--- | :--- |
| **Web UI** | Vite / React / Nginx | 80 | 80 / 443 | Public |
| **Backend API** | ASP.NET Core 8 (.NET 8) | 5050 | 5050 / 443 | Public (via Reverse Proxy) |
| **Agent Service** | Python 3.11 / FastAPI | 8000 | None | Internal Only |
| **Database** | PostgreSQL 17 | 5432 | None | Internal Only |

---

## 3. Environment Separation Matrix

| Environment | Purpose | Database Host | External Auth / URLs | Debug & Seed Flags |
| :--- | :--- | :--- | :--- | :--- |
| **Development** | Local development | `localhost:5430` | `http://localhost:5173` | `Seed:DemoData=true`, Detailed logging |
| **Testing** | CI/CD automated validation | In-Memory / Ephemeral | Mock services | `Seed:DemoData=false`, Mock LLM provider |
| **Staging** | Pre-production testing | Isolated cloud DB | Staging domain | `Seed:DemoData=false`, Non-root containers |
| **Production** | Live healthcare coordination | High-Availability Managed DB | Dedicated TLS domain | `Seed:DemoData=false`, Strict CSP, Rate limits |

---

## 4. Pre-Deployment Checklist

1. [ ] Validate that all automated tests pass across backend, agent service, and frontend.
2. [ ] Verify `compose.prod.yaml` or Kubernetes manifests have environment-injected secrets (no hardcoded credentials).
3. [ ] Confirm PostgreSQL user permissions are scoped to least privilege (`aserona_app` cannot drop tables).
4. [ ] Ensure TLS certificates (RSA 2048+ or ECC) are active on ingress.
5. [ ] Execute database backup prior to applying EF Core migrations.
6. [ ] Confirm CORS origins are strictly locked to authorised hospital portal domains.
7. [ ] Validate API gateway health probes (`/health` and `/health/ready`).

---

## 5. Deployment Step-by-Step Procedure

### Stage 1: Database Migration
```bash
# Verify pending migrations without destructive changes
dotnet ef migrations script --idempotent --output /tmp/migration.sql --project backend/src/Aserona.Api/Aserona.Api.csproj

# Apply migration to target production database
dotnet ef database update --project backend/src/Aserona.Api/Aserona.Api.csproj
```

### Stage 2: Container Deployment (Docker Compose / Managed Containers)
```bash
# Pull and deploy with hardened production compose
docker compose -f compose.prod.yaml pull
docker compose -f compose.prod.yaml up -d --remove-orphans
```

### Stage 3: Post-Deployment Smoke Test
```bash
# 1. Check Backend Liveness & Readiness Probes
curl -f https://api.aserona.health/health
curl -f https://api.aserona.health/health/ready

# 2. Check Agent Service Internal Probe (via internal container exec or gateway)
docker exec aserona-prod-agent-service curl -f http://localhost:8000/health

# 3. Check Security Headers
curl -I https://api.aserona.health/health | grep -E "X-Content-Type-Options|X-Frame-Options|Content-Security-Policy"
```

