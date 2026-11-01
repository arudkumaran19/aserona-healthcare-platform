# Aserona Platform: Setup & Installation Guide
## Complete Local & Staging Environment Setup Procedures

**Document Version:** 1.0.0 (Release Candidate)  
**System:** Aserona Healthcare Supply Coordination Platform  
**Target Release:** Enterprise Release Candidate (v1.0.0)  
**Author:** DevOps & Principal Systems Engineering Lead  

---

### 1. Prerequisites & System Requirements

Ensure the host development environment meets the following software requirements:

| Component | Minimum Version | Verified Version | Purpose |
|---|---|---|---|
| **Operating System** | Windows 10/11, macOS, Linux | Windows 11 (x64) | Host OS |
| **.NET SDK** | 8.0.x | 8.0.427 | ASP.NET Core Web API & Test Projects |
| **Python** | 3.11+ | 3.12.7 | FastAPI & LangGraph AI Agent Service |
| **Node.js** | 20.x+ | 22.x+ / npm 10+ | React Web Frontend Development & Build |
| **Flutter SDK** | 3.24+ | 3.24+ | Mobile Logistics Field Officer Client |
| **PostgreSQL** | 16+ | PostgreSQL 17 (Docker) | Primary Persistence Engine |
| **Docker Desktop** | 4.25+ | Docker Desktop (WSL2) | Local Containerized Database |

---

### 2. Monorepo Repository Structure

```
aserona/
├── backend/                  # ASP.NET Core 8 Web API & Unit/API/Integration Tests (661 tests)
│   ├── src/Aserona.Api/     # Authoritative Web API service
│   └── tests/               # Aserona.UnitTests, Aserona.Api.Tests, Aserona.IntegrationTests
├── agent-service/            # Python 3.12 FastAPI & LangGraph AI Agent Service
│   ├── src/aserona_agents/  # Multi-agent graph, safety guardrails, tools
│   ├── tests/               # 362 pytest automated test suite
│   └── .venv/               # Virtual environment
├── web/                      # React 19 / TypeScript / Vite Management Portal
│   ├── src/                 # Features, components, layouts, state management
│   └── tests/               # 255 Vitest automated test suite
├── mobile/                   # Flutter Field Officer Mobile Client
│   ├── lib/                 # Screens, models, services, SignalR tracking
│   └── test/                # 93 Flutter widget and workflow test suite
├── compose.yaml              # Docker Compose multi-service definition
├── .env.example              # Centralized environment template
└── tests.py                  # Complete monorepo automated test runner (1,371 tests)
```

---

### 3. Step-by-Step Environment Configuration

#### Step 3.1: Configure Root Environment Variables
1. Copy the centralized environment template in the repository root:
   ```powershell
   Copy-Item .env.example .env
   ```
2. Verify or update core variables:
   ```ini
   # Database Configuration
   POSTGRES_DB=aserona
   POSTGRES_USER=aserona
   POSTGRES_PASSWORD=aserona_dev_password
   POSTGRES_PORT=5430
   DATABASE_CONNECTION_STRING=Host=localhost;Port=5430;Database=aserona;Username=aserona;Password=aserona_dev_password

   # Service Endpoints
   API_BASE_URL=http://localhost:5050
   AGENT_SERVICE_URL=http://127.0.0.1:8000
   VITE_API_URL=http://localhost:5050
   VITE_AGENT_API_URL=http://127.0.0.1:8000

   # JWT Security
   JWT_ISSUER=Aserona.Api
   JWT_AUDIENCE=Aserona.Client
   JWT_SIGNING_KEY=HoOeYL3F2xPhZY+Px4gWS3zfbtnreq4o69ivATfKCB2lab2GSOq9PaNPcbD7VyY4vdHonz9ecREeDXh92nBYtQ==

   # External Routing (Optional - Haversine fallback active if empty)
   OPENROUTESERVICE_API_KEY=your_ors_api_key_here
   ```

#### Step 3.2: Launch PostgreSQL Engine
Start the containerized PostgreSQL instance using Docker Compose:
```powershell
docker compose up -d postgres
```
Verify the container status:
```powershell
docker ps --filter "name=aserona-postgres"
```
The database will be healthy and listening on `localhost:5430`.

#### Step 3.3: Database Initialization & Seeding
The backend application includes an idempotent `DbInitializer.cs` that executes automatically on startup:
- Creates all missing tables, foreign keys, and indexes.
- Enforces `CK_Deliveries_ValidSource` check constraint.
- Configures partial unique indexes `IX_Deliveries_PurchaseOrderId_Active` and `IX_Deliveries_TransferRequestId_Active`.
- Seeds essential test users, facilities, medicines, and initial inventory balances.

---

### 4. Service Startup Procedures

#### Service 1: ASP.NET Core Backend API (Port 5050)
Open a terminal in the repository root and run:
```powershell
dotnet run --project backend/src/Aserona.Api/Aserona.Api.csproj --urls "http://localhost:5050"
```
**Verification:**
Navigate to `http://localhost:5050/health`. Expected response:
```json
{"status":"ok"}
```
Interactive Swagger API documentation is available at: `http://localhost:5050/swagger`.

#### Service 2: FastAPI AI Agent Service (Port 8000)
1. Initialize the Python virtual environment (if not already created):
   ```powershell
   cd agent-service
   python -m venv .venv
   .venv\Scripts\pip install -r requirements.txt
   ```
2. Start the agent service:
   ```powershell
   .venv\Scripts\python -m uvicorn aserona_agents.main:app --host 127.0.0.1 --port 8000 --reload
   ```
   *Alternative:* Run the root starter script: `start-agent.cmd`.

**Verification:**
Navigate to `http://127.0.0.1:8000/health`. Expected response:
```json
{"status":"healthy","service":"aserona-agent-service","version":"1.0.0"}
```
Interactive API docs are available at: `http://127.0.0.1:8000/docs`.

#### Service 3: React Web Frontend (Port 5173)
Open a terminal in the `web/` directory:
```powershell
cd web
npm install
npm run dev
```
**Verification:**
Open your browser and navigate to `http://localhost:5173`. The Aserona management portal login screen will load.

#### Service 4: Flutter Mobile Client (Emulator or Physical Device)
Open a terminal in the `mobile/` directory:
```powershell
cd mobile
flutter pub get
flutter run
```

---

### 5. Verified Demonstration Accounts

| Role | Email | Password | Scope & Permissions |
|---|---|---|---|
| **System Administrator** | `admin@aserona.com` | `Admin123!` | Global administration, user management, audit logs |
| **Hospital Manager** | `manager@aserona.com` | `Password123!` | Procurement approvals, redistribution authorization |
| **Hospital Pharmacist** | `pharmacist@aserona.com` | `Password123!` | Inventory verification, stock receipt, consumption entry |
| **Field Logistics Officer**| `officer@aserona.com` | `Password123!` | Mobile task acceptance, live GPS tracking, delivery handoff |

---

### 6. Automated Testing & Verification

To run all automated test suites across all tiers in one unified command:
```powershell
python tests.py
```
This executes all 1,371 automated tests across the monorepo:
1. Backend Unit Tests (319 tests)
2. Backend API Tests (205 tests)
3. Backend Integration Tests (137 tests)
4. AI Agent Service Tests (362 tests)
5. Web Vitest Tests (255 tests)
6. Flutter Static Analysis & Tests (93 tests)

To execute live full-stack E2E scenario assertions against the running backend and database:
```powershell
agent-service\.venv\Scripts\python scratch/stage_d_e_h_comprehensive_e2e.py
```
All 21 assertions will execute and report `ALL STAGE B, D, E, H INTEGRATION SCENARIOS COMPLETED SUCCESSFULLY!`.

---

### 7. Troubleshooting & Common Pitfalls

| Issue | Cause | Solution |
|---|---|---|
| `Docker pipe not found` | Docker Desktop daemon not initialized | Launch Docker Desktop and wait for WSL engine readiness before starting containers |
| `Port 5430 already in use` | Existing container or process bound to 5430 | Run `docker ps` to verify running container; do not run concurrent Postgres on 5430 |
| `Binary locked by Aserona.Api.exe` | Running API instance locks build output | Run `taskkill /F /IM Aserona.Api.exe` before rebuilding backend projects |
| `OpenRouteService 504 Timeout` | External API network latency | System automatically applies deterministic Haversine fallback; no manual intervention required |
| `Unauthenticated SignalR connection` | Missing Bearer token in negotiate request | Ensure client passes `accessTokenFactory` returning valid JWT token during hub connection |
