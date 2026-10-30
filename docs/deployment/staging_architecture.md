# Aserona Platform: Staging Architecture Specification

## 1. Architecture Overview

The staging environment replicates the complete production topology while enforcing complete data isolation, network security boundaries, and resource budgeting.

```
                      +-----------------------------+
                      |    Staging Ingress / Web    |
                      |   (Host: Port 5174 -> 80)   |
                      +-----------------------------+
                                     |
                                     v
                      +-----------------------------+
                      |   ASP.NET Core Staging API  |
                      |  (Host: Port 5055 -> 5050)  |
                      +-----------------------------+
                                     |
                  +------------------+------------------+
                  |                                     |
                  | (Isolated internal-net)             | (Isolated internal-net)
                  v                                     v
     +--------------------------+          +--------------------------+
     |   FastAPI Agent Service  |          |   PostgreSQL Staging DB  |
     |      (Port 8000)         |          |       (Port 5432)        |
     +--------------------------+          +--------------------------+
```

---

## 2. Network & Boundary Separation

1. **Dual Network Isolation:**
   - `public-net`: Connects Web and Backend API for client traffic.
   - `internal-net`: Strictly isolated (`internal: true`). Only Backend API, Agent Service, and PostgreSQL communicate over this network. Neither the database nor the agent service is reachable directly from the host or external internet.
2. **Port Scoping:**
   - Web staging runs on `5174` (avoiding local Vite `5173`).
   - Backend staging runs on `5055` (avoiding local API `5050`).
   - PostgreSQL and Agent Service expose **no external ports**.
3. **Environment Security:**
   - Non-root execution (`$APP_UID` in .NET, `appuser` in Python).
   - Container healthchecks on all services ensure deterministic startup order.

