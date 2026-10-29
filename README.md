# Aserona — Healthcare Supply Coordination Platform

> **Essential supplies. Connected care.**  
> A distributed, resilient healthcare supply chain management and multi-agent coordination platform for regional hospital networks, medical warehouses, and community dispensaries.

---

## 1. Product Overview

**Aserona** is an enterprise-grade healthcare supply chain, inventory redistribution, shortage forecasting, and procurement coordination platform. Built for regional hospital networks, central medical stores, and field dispensaries, Aserona integrates deterministic healthcare supply rules with autonomous multi-agent AI to automate operational supply chain handoffs and balance medicine availability across facilities.

The platform is strictly bounded to an **operational healthcare logistics scope** (supply levels, transit routing, burn rate forecasting, purchase order formulation; strictly preventing autonomous clinical diagnosis, prescriptions, or patient drug substitutions).

The platform combines:
- **Authoritative Backend**: ASP.NET Core 8 Web API with Entity Framework Core 8 and PostgreSQL 17.
- **Unified Delivery Architecture**: Shared `IDeliveryService` and `DeliveryService` handling routing, live telemetry, and idempotent warehouse receipt for both procurement and redistribution.
- **Autonomous Multi-Agent AI Service**: Python 3.12 / LangGraph / FastAPI service providing inventory audits, consumption forecasting, redistribution optimization, and policy-governed procurement validation with human-in-the-loop checkpoints.
- **Web Operational Portal**: Modern React 19 / TypeScript 5.9 / Vite 8 single-page application for clinical coordinators, pharmacy directors, and store managers.
- **Mobile Field Application**: Flutter 3.24+ / Dart mobile application for real-time field officer task dispatch, transit tracking, and physical delivery verification.
- **Real-Time Communication**: SignalR WebSocket hubs for live delivery tracking, status transitions, and urgent alerts.

---

## 2. Core Capabilities

### 2.1 Autonomous Multi-Agent Supply Coordination (LangGraph)
Aserona features an orchestrated multi-agent engine built with LangGraph:
- **CoordinatorAgent**: Dynamically classifies user operational intent, delegates tasks to specialist agents, aggregates findings, and enforces human-in-the-loop approval checkpoints.
- **DemandAgent**: Computes burn rates, consumption velocity, days of supply runway, and projected stockout dates using moving average and exponential smoothing.
- **InventoryAgent**: Audits batch lot balances, safety stock thresholds, usable reserves, and FEFO 90-day expiry windows.
- **ProcurementAgent**: Evaluates supplier risk scores, lead times, cold-chain compatibility, and formulates draft purchase orders.
- **RedistributionAgent**: Evaluates regional candidate supply facilities based on geographical proximity, surplus capacity, and GIS routing (OpenRouteService with Haversine fallback) to propose transfer allocations.

### 2.2 Shared Logistics & Live Delivery Tracking
- **Unified Delivery Architecture**: Both commercial procurement purchase orders and inter-facility redistribution transfers route through the single authoritative `IDeliveryService`.
- **Database Engine Constraints**: PostgreSQL engine-level check constraint `CK_Deliveries_ValidSource` and partial unique active indexes guarantee unambiguous source exclusivity and prevent duplicate active dispatches.
- **Real-Time Telemetry Streaming**: Couriers transmit GPS coordinates, broadcasting live position updates over SignalR `TransferHub` to web and mobile interactive map monitors.
- **Idempotent Inventory Receipts**: State mutations execute within atomic database transactions. Completed receipts reject duplicates with HTTP 409/400 to prevent double-crediting inventory balances.

### 2.3 Closed-Loop Operational Handoffs & Human Governance
- **Human-in-the-Loop Governance**: AI specialists propose transfers or purchase orders, but physical state mutations require explicit managerial authorization.
- **Dual-Signature Authorization**: High-value purchase orders and critical stock transfers require independent reviewer signatures in the Web Portal.
- **Multi-Layer Safety & Ethics**: The `InputGuard` security layer strips invisible characters, resolves homoglyphs, prevents prompt injection, and enforces non-clinical boundaries.

---

## 3. Technology Stack

| Tier | Technologies |
| :--- | :--- |
| **Backend API** | C# 12, .NET 8.0, ASP.NET Core Web API, Entity Framework Core 8.0, Npgsql, SignalR, FluentValidation |
| **Relational Database** | PostgreSQL 17 on Port 5430 (51 tables in `public` schema, engine check constraints, partial unique indexes) |
| **Agent AI Service** | Python 3.12, FastAPI, LangGraph, LangChain Core, Pydantic v2, Google Gemini & Local Ollama providers |
| **Web Portal** | React 19, TypeScript 5.9, Vite 8, TanStack Query v5, React Router v7, Leaflet / React-Leaflet, Framer Motion |
| **Mobile Application** | Flutter 3.24+, Dart, Provider state management, SignalR Core, Flutter Map, LatLong2 |
| **External Routing** | OpenRouteService REST API with automatic, deterministic Haversine fallback engine |
| **Infrastructure** | Docker, Docker Compose, GitHub Actions CI/CD |

---

## 4. System Architecture

```mermaid
graph TD
    WebClient["Aserona Web Portal (React 19 + TypeScript + Vite)"] -->|HTTPS REST & SignalR WebSocket| ASPNET["Aserona Backend API (.NET 8 Web API)"]
    MobileClient["Aserona Mobile App (Flutter 3.24+)"] -->|HTTPS REST & SignalR WebSocket| ASPNET
    
    ASPNET -->|EF Core 8 / Npgsql| Postgres[(PostgreSQL 17 Database - Port 5430)]
    ASPNET -->|Internal Mutual Service Token| AgentService["Aserona Multi-Agent Service (FastAPI + LangGraph)"]
    
    AgentService -->|LLM API / Local Model| LLMProvider["Google Gemini / Ollama (llama3.2)"]
    ASPNET -->|HTTP REST| GIS["OpenRouteService GIS API (Haversine Fallback)"]
```

### Architectural Principles:
1. **Authoritative Backend**: ASP.NET Core is the single authoritative source of business logic, access control, audit logging, and data persistence.
2. **Unified Delivery Service**: Procurement and redistribution use the exact same delivery service, telemetry stream, and tracking models.
3. **Engine-Level Invariants**: Check constraints (`CK_Deliveries_ValidSource`) and partial unique indexes enforced directly in PostgreSQL.
4. **Resilient Routing**: Road routing automatically falls back to deterministic Haversine geographic calculation on network timeout or API rate limits.
5. **Human-in-the-Loop Safety**: AI agents cannot autonomously execute financial commitments or modify physical inventory without human approval.
6. **Non-Clinical Boundary**: Coordinates supply chain logistics; strictly prevents medical diagnosis, prescription, or clinical drug substitution.

---

## 5. Repository Structure

```
aserona/
├── backend/                         # ASP.NET Core 8 Web API & Tests
│   ├── src/Aserona.Api/           # Core API implementation
│   │   ├── Controllers/             # REST Controllers (Auth, Deliveries, Shortages, Transfers, etc.)
│   │   ├── Features/                # Vertical Slices (Procurement, Redistribution, Inventory, Demand)
│   │   ├── Domain/                  # Entities, Enums, Value Objects
│   │   ├── Infrastructure/          # EF Core Persistence, SignalR Hubs, Routing Service
│   │   └── Security/                # ISystemAuditService, Authorization Policies
│   └── tests/                       # Automated Backend Test Suites (570 passing tests)
│       ├── Aserona.UnitTests/       # Domain and business logic unit tests (253 tests)
│       ├── Aserona.Api.Tests/       # Controller and API slice tests (187 tests)
│       └── Aserona.IntegrationTests/# Integration tests via WebApplicationFactory (130 tests)
├── agent-service/                   # Autonomous Multi-Agent AI Service (Python 3.12 / LangGraph)
│   ├── src/aserona_agents/        # CoordinatorAgent, 4 Specialist Agents, Safety Guardrails, Tools
│   ├── tests/                       # Pytest automated test suite (362 passing tests)
│   └── .venv/                       # Python virtual environment
├── web/                             # Clinical Coordinator & Manager Web Portal (React 19 / Vite 8)
│   ├── src/
│   │   ├── features/                # Domain features (coordinator, demand, inventory, procurement, redistribution)
│   │   ├── layouts/                 # DashboardLayout, AuthLayout
│   │   └── pages/                   # TrackingPage, AdminPage, HomePage, DashboardPage
│   └── tests/                       # Vitest test suite (212 passing tests)
├── mobile/                          # Field Officer Mobile Client (Flutter 3.24+)
│   ├── lib/                         # Mobile screens, models, services, SignalR tracking
│   └── test/                        # Flutter widget and workflow test suite (93 passing tests)
├── docs/                            # Comprehensive Technical Documentation Suite
│   ├── architecture/                # System Architecture & Subsystem Blueprints
│   ├── setup/                       # Setup & Installation Guide
│   ├── api/                         # REST & SignalR API Integration Guide
│   ├── database/                    # Database Architecture & Schema Specification
│   ├── agents/                      # Agentic AI Orchestration & Guardrails Guide
│   ├── reports/                     # Quality Reports & Phase 10 Release Readiness Report
│   ├── deployment/                  # Container Topology & Operations Guide
│   ├── demonstration/               # Academic Demonstration Guide & Viva Evaluation Script
│   └── known_limitations_and_future_work.md # Operational boundaries & post-release roadmap
├── compose.yaml                     # Unified Docker Compose development orchestration
├── .env.example                     # Centralized environment configuration template
└── tests.py                         # Complete monorepo automated test runner
```

---

## 6. Local Quickstart

### Prerequisites
- [.NET 8.0 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)
- [Node.js 20+](https://nodejs.org/) & `npm`
- [Python 3.12+](https://www.python.org/)
- [Flutter 3.24+](https://flutter.dev/) (for mobile development)
- [Docker & Docker Compose](https://www.docker.com/)

### 1. Environment Configuration
Copy `.env.example` to `.env` in the repository root:
```bash
cp .env.example .env
```
Configure your local secrets and LLM provider settings in `.env`.

### 2. Run with Docker Compose
```bash
docker compose up -d
```
Services will be accessible at:
- Web Portal: `http://localhost:5173`
- Backend API & Swagger: `http://localhost:5050/swagger`
- Multi-Agent AI Service: `http://localhost:8000/docs`
- PostgreSQL Database: `localhost:5430`

### 3. Run Manually for Local Development

#### Database (PostgreSQL 17 via Docker)
```bash
docker compose up -d postgres
```

#### Backend API (.NET 8)
```bash
dotnet run --project backend/src/Aserona.Api/Aserona.Api.csproj --urls "http://localhost:5050"
```

#### Agent Service (Python 3.12)
```bash
cd agent-service
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
python -m uvicorn aserona_agents.main:app --host 127.0.0.1 --port 8000 --reload
```
*Alternative starter on Windows:* `start-agent.cmd`

#### Web Application (React 19 + Vite 8)
```bash
cd web
npm install
npm run dev
```

#### Mobile Application (Flutter)
```bash
cd mobile
flutter pub get
flutter run
```

---

## 7. Verification & Test Baseline

All test suites across the entire monorepo execute and pass with zero failures:

| Component | Framework | Executed | Passed | Failed | Skipped | Status |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **Backend Unit Tests** | xUnit, FluentAssertions (.NET 8) | 253 | 253 | 0 | 0 | **PASSED** |
| **Backend API Tests** | xUnit, Moq, InMemory EF Core | 187 | 187 | 0 | 0 | **PASSED** |
| **Backend Integration Tests**| xUnit, WebApplicationFactory | 130 | 130 | 0 | 0 | **PASSED** |
| **AI Agent Service Tests** | Pytest, AnyIO (Python 3.12) | 362 | 362 | 0 | 0 | **PASSED** |
| **Web Portal Tests** | Vitest, Testing Library (React 19) | 212 | 212 | 0 | 0 | **PASSED** |
| **Mobile App Tests** | Flutter Test (Flutter 3.24+) | 93 | 93 | 0 | 0 | **PASSED** |
| **Live Full-Stack E2E** | Python E2E live scenario suite | 21 | 21 | 0 | 0 | **PASSED** |
| **TOTAL** | **Across All Subsystems** | **1,258** | **1,258** | **0** | **0** | **100% PASS RATE** |

### Running the Complete Test Suite
Execute the centralized monorepo test runner:
```bash
python tests.py
```
To run targeted suites:
```bash
python tests.py --backend    # Backend unit, API, and integration tests
python tests.py --agent      # Python AI agent pytest suite
python tests.py --web        # React web Vitest suite
python tests.py --mobile     # Flutter static analysis and tests
python tests.py --all        # All automated suites plus live E2E scenario audit
```

---

## 8. Comprehensive Documentation Suite

Authoritative engineering guides and reports are maintained in the [`docs/`](docs/) directory:

1. [**Final System Architecture**](docs/architecture/final_system_architecture.md): Multi-tier architecture, system topology, shared delivery service, and trust boundaries.
2. [**Setup & Installation Guide**](docs/setup/setup_and_installation_guide.md): Prerequisites, unified `.env`, database initialization, service startup, and test credentials.
3. [**API & Integration Guide**](docs/api/api_and_integration_guide.md): REST endpoints, JWT authentication, SignalR hub events, and agent gateway protocol.
4. [**Database Architecture & Schema**](docs/database/database_architecture_and_schema.md): 51 PostgreSQL tables, `CK_Deliveries_ValidSource`, partial unique indexes, and transactions.
5. [**Agentic AI Orchestration Guide**](docs/agents/agentic_ai_orchestration_guide.md): 5-agent LangGraph topology, specialist agents, input guardrails, and human checkpoints.
6. [**Testing & Quality Report**](docs/reports/testing_and_quality_report.md): Execution outputs, 1,258 verified tests, 0 failures, and compiler warnings analysis.
7. [**Deployment & Operations Guide**](docs/deployment/deployment_and_operations_guide.md): Container topology, `.env` matrix, startup dependencies, backup/restore, and rollback.
8. [**Academic Demonstration Guide**](docs/demonstration/academic_demonstration_guide.md): 5 golden viva demonstration scenarios, evaluator script, and technical contributions.
9. [**Known Limitations & Future Work**](docs/known_limitations_and_future_work.md): Free-tier constraints, non-clinical boundary, and post-release roadmap.
10. [**Phase 10 Final Release Readiness Report**](docs/reports/phase10_final_release_readiness_report.md): Release readiness decision and Full-Stack Acceptance Matrix.

---

## 9. Provenance, Licensing & Attribution

Aserona was originally established as a collaborative university project under the working title *Aserona* by a student engineering team (Arudkumaran V., Sathurstiga S., ILHAM MM, Vaisnavi L.). 

This repository represents the independent, audited, professionally rebranded, hardened, and verified production release candidate edition maintained by Arudkumaran Vengadeswaran. The original shared development history is preserved privately for provenance, academic verification, and historical audit.

Licensed under the [MIT License](LICENSE).
