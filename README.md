# Aserona — Healthcare Supply Coordination Platform

> **Essential supplies. Connected care.**  
> A distributed, resilient clinical supply chain management and multi-agent coordination platform for regional hospital networks, medical warehouses, and community dispensaries.

---

## 1. Product Overview

**Aserona** is an enterprise-grade healthcare supply chain, inventory redistribution, shortage forecasting, and procurement coordination platform. Built for regional hospital networks, central medical stores, and field dispensaries, Aserona integrates deterministic clinical business rules with autonomous multi-agent AI to automate operational supply chain handoffs and balance medicine availability across facilities.

The platform combines:
- **Authoritative Backend**: ASP.NET Core 8 Web API with Entity Framework Core and PostgreSQL 17.
- **Autonomous Multi-Agent AI Service**: Python 3.11 / LangGraph / FastAPI service providing inventory audits, consumption forecasting, redistribution optimization, and policy-governed procurement validation.
- **Web Operational Portal**: Modern React 19 / TypeScript / Vite single-page application for clinical coordinators, pharmacy directors, and store managers.
- **Mobile Field Application**: Flutter 3.29 / Dart 3.7 mobile application for real-time field officer task dispatch, transit tracking, and physical delivery verification.
- **Real-Time Communication**: SignalR WebSocket hubs for live transfer tracking, status transitions, and urgent alerts.

---

## 2. Core Capabilities

### 2.1 Autonomous Multi-Agent Supply Coordination
Aserona features an orchestrated multi-agent engine built with LangGraph:
- **Coordinator Agent**: Dynamically classifies user operational intent, coordinates specialist agents, and synthesizes structured findings.
- **Inventory Audit Specialist**: Audits batch lot balances, safety stock thresholds, usable reserves, and FEFO 90-day expiry windows.
- **Demand & Shortage Specialist**: Computes burn rates, consumption velocity, days of supply runway, and projected stockout dates using moving average and exponential smoothing.
- **Stock Redistribution Specialist**: Evaluates regional candidate supply facilities based on geographical proximity, surplus capacity, and GIS routing (OpenRouteService with Haversine fallback) to propose transfer allocations.
- **Procurement & Safety Policy Gate**: Enforces cold-chain rules, maximum order values, supplier tier compliance, and storage compatibility, automatically generating draft purchase orders when local redistribution cannot fulfill a clinical deficit.

### 2.2 Closed-Loop Operational Handoffs
- **Human-in-the-Loop Governance**: AI specialists propose transfers or purchase orders, but state mutations require explicit clinical approval.
- **Path A (Transfer Approval)**: Approving a transfer proposal reserves stock in the donor facility, assigns an available field officer, streams a real-time SignalR `TaskAssigned` alert, and initiates GPS transit tracking.
- **Path B (Transfer Rejection)**: Rejecting a transfer automatically creates a `ReplenishmentRequest` and routes the item into an automated supplier replenishment queue.
- **Physical Delivery Verification**: Field officers confirm pickups, stream transit coordinates, and record physical delivery receipts with barcode verification.

---

## 3. Technology Stack

| Tier | Technologies |
| :--- | :--- |
| **Backend API** | C# 12, .NET 8.0, ASP.NET Core Web API, Entity Framework Core 8.0, Npgsql, SignalR, FluentValidation |
| **Relational Database** | PostgreSQL 17 (dual-context architecture for core ERP and redistribution logistics) |
| **Agent AI Service** | Python 3.12, FastAPI, LangGraph, LangChain Core, Pydantic v2, Google Gemini & Local Ollama providers |
| **Web Portal** | React 19, TypeScript 5, Vite, TanStack Query, React Router v7, Recharts, Lucide React, Tailwind / Vanilla CSS |
| **Mobile Application** | Flutter 3.29, Dart 3.7, Riverpod, GoRouter, SignalR Core, Flutter Map, LatLong2, Mobile Scanner |
| **Infrastructure** | Docker, Docker Compose, GitHub Actions CI/CD |

---

## 4. System Architecture

```mermaid
graph TD
    WebClient["Aserona Web Portal (React 19 + TS + Vite)"] -->|HTTPS / REST & SignalR| ASPNET["Aserona Backend API (.NET 8 Web API)"]
    MobileClient["Aserona Mobile App (Flutter 3.29)"] -->|HTTPS / REST & SignalR| ASPNET
    
    ASPNET -->|EF Core / Npgsql| Postgres[(PostgreSQL 17 Database)]
    ASPNET -->|Internal Service Token| AgentService["Aserona Multi-Agent Service (FastAPI + LangGraph)"]
    
    AgentService -->|LLM API / Local Model| LLMProvider["Google Gemini / Ollama (llama3)"]
    ASPNET -->|HTTP REST| GIS["OpenRouteService GIS API"]
```

### Architectural Principles:
1. **Authoritative Backend**: ASP.NET Core is the single authoritative source of business logic, access control, audit logging, and data persistence.
2. **Stateless Agent Execution**: The Python multi-agent service is internal, stateless, and reachable only through authenticated internal service calls from the backend.
3. **Single Database Source of Truth**: Relational schemas for inventory balances, batches, transfers, and forecasts reside in PostgreSQL.
4. **Resilient Routing & Fallback**: GIS road routing falls back to Haversine geographic calculation if external routing services are unreachable.
5. **Human-in-the-Loop Safety**: No automated agent can execute financial or physical inventory mutations without explicit managerial authorization.

---

## 5. Repository Structure

```
aserona/
├── backend/                         # ASP.NET Core 8 Web API
│   ├── src/MediStock.Api/           # Core API implementation
│   │   ├── Controllers/             # REST API Controllers
│   │   ├── Features/                # Vertical Slices (Auth, Demand, Inventory, Procurement, Redistribution, Validation, Workflow)
│   │   ├── Domain/                  # Entities, Enums, Rules
│   │   ├── Data/                    # Redistribution context & DbInitializer
│   │   └── Infrastructure/          # ApplicationDbContext, Identity, SignalR, Routing
│   └── tests/                       # Automated Test Suites (531 passing tests)
│       ├── MediStock.Api.Tests/     # API slice and feature tests
│       ├── MediStock.UnitTests/     # Domain and business logic unit tests
│       └── MediStock.IntegrationTests/ # In-memory API integration tests
├── agent-service/                   # Autonomous Multi-Agent AI Service (Python 3.12 / LangGraph)
│   ├── src/medistock_agents/        # Agents, orchestration graph, tools, guards, safety
│   ├── tests/                       # Pytest test suite (247 passing tests)
│   ├── demonstration_runner.py      # Operational verification runner
│   └── e2e_verification.py          # End-to-end integration verification suite
├── web/                             # Clinical Coordinator & Manager Web Portal (React 19 / Vite)
│   ├── src/
│   │   ├── features/                # Domain features (coordinator, demand, inventory, procurement, redistribution)
│   │   ├── layouts/                 # DashboardLayout, AuthLayout
│   │   └── pages/                   # Application pages
│   └── tests                        # Vitest test suite (210 passing tests)
├── mobile/                          # Operational Field Officer App (Flutter 3.29 / Dart 3.7)
│   ├── lib/                         # Mobile features, router, maps, scanner
│   └── test/                        # Flutter widget test suite (92 passing tests)
├── docs/                            # Architectural documentation & ADRs
│   ├── adr/                         # Architectural Decision Records (ADR-001 through ADR-008)
│   └── architecture/                # Detailed subsystem architectures
├── deployment/                      # Docker deployment configurations
└── compose.yaml                     # Unified Docker Compose development orchestration
```

---

## 6. Local Quickstart

### Prerequisites
- [.NET 8.0 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)
- [Node.js 20+](https://nodejs.org/) & `npm`
- [Python 3.11+](https://www.python.org/)
- [Flutter 3.29+](https://flutter.dev/) (for mobile development)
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
- PostgreSQL: `localhost:5430`

### 3. Run Manually for Local Development

#### Backend (.NET 8)
```bash
cd backend
dotnet restore
dotnet run --project src/MediStock.Api
```

#### Agent Service (Python)
```bash
cd agent-service
python -m venv .venv
source .venv/bin/activate  # Or .venv\Scripts\activate on Windows
pip install -e .
uvicorn medistock_agents.main:app --host 127.0.0.1 --port 8000 --reload
```

#### Web Application (React + Vite)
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

All test suites across the entire monorepo pass without errors:

| Component | Framework | Tests | Status |
| :--- | :--- | :--- | :--- |
| **Backend API** | xUnit, FluentAssertions (.NET 8) | 531 tests | **PASSED** (0 failures) |
| **Web Portal** | Vitest, Testing Library (React 19) | 210 tests | **PASSED** (0 failures) |
| **Agent Service** | Pytest, AnyIO (Python 3.12) | 247 tests | **PASSED** (0 failures) |
| **Mobile App** | Flutter Test (Flutter 3.29) | 92 tests | **PASSED** (0 failures) |
| **Total** | | **1,080 tests** | **100% Pass Rate** |

To run all automated test suites:
```bash
# Backend
dotnet test backend/MediStock.sln

# Web
cd web && npm test && npm run build

# Agent Service
cd agent-service && pytest tests

# Mobile
cd mobile && flutter analyze && flutter test
```

---

## 8. Git Workflow & Solo-Development Strategy

For ongoing maintenance and feature development in Aserona:
- **Default Branch**: `main` (production-ready baseline).
- **Development Branch**: `develop` (integration and active feature staging).
- **Branch Naming**:
  - `feat/<feature-name>`: New functionality
  - `fix/<bug-description>`: Defect repairs
  - `refactor/<subsystem>`: Structural code improvements
  - `docs/<topic>`: Documentation updates
- **Pull Request & Merge Hygiene**:
  - All automated test suites must pass before merging.
  - Linear Git history or clean squash-and-merge commits preferred.
  - No secret tokens, credentials, or personal keys committed to any branch.

---

## 9. Provenance, Licensing & Attribution

Aserona was originally established as a collaborative university project under the working title *MediStock* by a student engineering team (Arudkumaran V., Sathurstiga S., ILHAM MM, Vaisnavi L.). 

This repository represents the independent, audited, professionally rebranded, and hardened production edition of the platform maintained by Arudkumaran Vengadeswaran. The original shared development history is preserved privately for provenance, academic verification, and historical audit.

Licensed under the [MIT License](LICENSE).
