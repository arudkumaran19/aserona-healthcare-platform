# Aserona: Enterprise Healthcare Supply Coordination & Intelligence Platform

[![Build & Test React Web](https://github.com/arudkumaran19/aserona-healthcare-platform/actions/workflows/web-ci.yml/badge.svg)](https://github.com/arudkumaran19/aserona-healthcare-platform/actions/workflows/web-ci.yml)
[![Backend CI](https://github.com/arudkumaran19/aserona-healthcare-platform/actions/workflows/backend-ci.yml/badge.svg)](https://github.com/arudkumaran19/aserona-healthcare-platform/actions/workflows/backend-ci.yml)
[![.NET 8.0](https://img.shields.io/badge/.NET-8.0-512BD4?logo=dotnet)](https://dotnet.microsoft.com/)
[![React 19](https://img.shields.io/badge/React-19.0-61DAFB?logo=react)](https://react.dev/)
[![TypeScript 5.9](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![Python 3.12](https://img.shields.io/badge/Python-3.12-3776AB?logo=python)](https://www.python.org/)
[![Flutter 3.24](https://img.shields.io/badge/Flutter-3.24-02569B?logo=flutter)](https://flutter.dev/)
[![PostgreSQL 17](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql)](https://www.postgresql.org/)
[![Compliance](https://img.shields.io/badge/Compliance-21%20CFR%20Part%2011%20%7C%20GS1%20EPCIS%202.0-0f766e)](#regulatory-compliance--data-integrity)
[![WCAG](https://img.shields.io/badge/Accessibility-WCAG%202.2%20AA-success)](#accessibility--inclusive-design)

> **Essential supplies. Connected care.**  
> A distributed, resilient healthcare supply chain management and multi-agent cognitive operations platform designed for regional hospital networks, central medical warehouses, and community dispensaries.

---

## 1. Executive Summary

**Aserona** is an enterprise-grade healthcare supply chain orchestration platform engineered to eliminate regional medicine stockouts, automate redistribution logistics, and enforce clinical supply governance across multi-tier hospital networks.

By bridging deterministic healthcare logistics rules with autonomous multi-agent AI orchestration, Aserona eliminates manual communication silos, forecasts critical inventory deficits, optimizes multi-node road transfers, and accelerates policy-compliant procurement.

The platform is strictly bounded to an **operational healthcare logistics scope** (inventory levels, transit telemetry, cold-chain compliance, burn rate forecasting, purchase order formulation) and explicitly enforces non-clinical boundaries that prevent autonomous medical diagnosis, prescriptions, or patient drug substitutions.

---

## 2. Platform Architecture & Core Subsystems

```mermaid
graph TD
    subgraph Client Tier
        WebClient["Aserona Web Portal (React 19 + TypeScript 5.9 + Vite 8)"]
        MobileClient["Aserona Mobile App (Flutter 3.24+)"]
    end

    subgraph Authoritative Gateway & Business Core
        ASPNET["Aserona API Gateway (.NET 8 Web API)<br/>Entity Framework Core 8 + SignalR"]
    end

    subgraph Intelligence & AI Operations
        AgentService["Aserona Multi-Agent Service (FastAPI + LangGraph)<br/>Dynamic Cognitive Mulling Pipeline"]
        LLMProvider["Cognitive Foundation Models<br/>(Google Gemini / Local Ollama)"]
    end

    subgraph Persistence & Infrastructure
        Postgres[("PostgreSQL 17 Enterprise Store (Port 5430)<br/>51 Relational Tables + Engine Invariants")]
        GIS["OpenRouteService GIS Engine<br/>(Deterministic Haversine Fallback)"]
    end

    WebClient -->|HTTPS REST & SignalR WebSocket| ASPNET
    MobileClient -->|HTTPS REST & SignalR WebSocket| ASPNET
    ASPNET -->|Npgsql / Distributed Locking| Postgres
    ASPNET -->|Internal Mutual Service Token| AgentService
    AgentService -->|LLM Structured Outputs| LLMProvider
    ASPNET -->|GIS Waypoint Telemetry| GIS
```

### Architectural Tenets
1. **Authoritative Backend**: ASP.NET Core 8 Web API serves as the single source of truth for business invariants, RBAC/PBAC authorization, and transactional persistence.
2. **Deterministic Database Engine Constraints**: PostgreSQL engine-level check constraints (e.g. `CK_Deliveries_ValidSource`) and partial unique indexes guarantee source exclusivity and prevent duplicate active dispatches.
3. **Unified Delivery Architecture**: Commercial procurement orders and peer-to-peer redistribution transfers execute through the single shared `IDeliveryService` pipeline.
4. **Resilient GIS Routing**: Road network routing automatically falls back to deterministic spherical Haversine geographic calculation on network latency or rate limit boundaries.
5. **Human-in-the-Loop Governance**: Multi-agent specialist models formulate transfer change manifests and purchase orders, but physical state mutations require authenticated human authorization.
6. **21 CFR Part 11 Electronic Records**: High-value transactions, hazardous stock adjustments, and emergency allocations require dual independent signatures, Meaning of Signature attestations, and cryptographic HMAC-SHA256 audit seals.

---

## 3. Flagship Functional Capabilities

### 3.1 Autonomous Multi-Agent Supply Coordination (LangGraph)
- **Coordinator Agent**: Dynamically classifies operational intent, arbitrates dialectic trade-offs between donor reserve buffers and recipient deficits, and synthesizes Pareto-optimal redistribution protocols.
- **Dynamic Cognitive Phases**: Real-time multi-agent reasoning stream displaying contextual cognitive phases (*Mulling* clinical intent, *Sleuthing* lot telemetry, *Excurring* cold-chain horizons, *Synthesizing* allocations, and *Validating* regulatory compliance).
- **Specialist Agent Swarm**:
  - `DemandAgent`: Forecasts consumption velocity, burn rates, and forward cover horizons.
  - `InventoryAgent`: Audits batch lots, FEFO expiry bands, and safe minimum stock thresholds.
  - `ProcurementAgent`: Evaluates approved supplier lead times, tier rules, and drafts EDI 850 orders.
  - `RedistributionAgent`: Identifies candidate supply facilities based on proximity, surplus buffers, and transit times.

### 3.2 Inventory Ledger & Cold-Chain Telemetry (GS1 & IoT)
- **High-Density Ledger**: Built on `DataTablePrimitive` with 3 selectable density tiers (Compact 32px, Normal 40px, Relaxed 48px), column sorting, and instant clinical filtering.
- **Cold-Chain Thermal Corridor Widget**: Real-time GATT telemetry monitor visualizing safe storage bands (2.0°C to 8.0°C), Mean Kinetic Temperature (MKT), and excursion alerts under WHO GDP standards.
- **GS1 DataMatrix (ISO/IEC 16022) Barcode Card**: Formatted 2D DataMatrix visualization verifying GTIN-14, expiration dates (YYMMDD), and lot numbers.
- **3-Tier Shelf-Life Urgency**: Dynamic FEFO countdown indicators color-coded by regulatory risk (*Critical* under 7 days, *Warning* 7 to 30 days, *Healthy* over 30 days).

### 3.3 Demand Forecasting & Guided Shortage Triage
- **3-Step Shortage Triage Wizard**: Progressive step workflow (`Step 1: Medicine & Facility`, `Step 2: Severity & Balances`, `Step 3: Review & Broadcast`) with automatic inventory balance pre-fills.
- **Probabilistic Demand Forecasting**: Recharts visualization rendering forward projections with P10 (optimistic lower bound), P50 (median run-rate), and P90 (pessimistic upper bound) uncertainty envelopes.
- **Operational KPI Ribbon**: Real-time telemetry tracking Total Consumed, Forecast Run-Rate, Statistical Confidence %, and Days of Forward Cover.

### 3.4 Redistribution Logistics & Vehicle Telemetry HUD
- **Live Fleet Tracking HUD**: Map interface powered by OpenStreetMap tiles and custom night-shift canvas filtering, displaying real-time vehicle speed, driver identity, cargo temperature, and road waypoints.
- **Candidate Facility Comparison**: Comparative evaluation matrix ranking potential donor facilities by distance, route transit duration, and local buffer retention.

### 3.5 Regulatory Pavilion & DSCSA Interoperability
- **4-Tab Regulatory Pavilion**: Centralized governance console spanning Jurisdiction Settings, EPCIS Events, EDI Gateway, and Merkle Proof Audit Verification.
- **W3C GS1 EPCIS 2.0 JSON-LD Modal**: Syntax-highlighted event inspector verifying `ObjectEvent`, `AggregationEvent`, SGLN read points, and Merkle tree root hashes with one-click clipboard export.

### 3.6 21 CFR Part 11 Electronic Signature Console
- **Master-Detail Approval Console**: Split-pane interface separating incoming PO requisition queues from granular line-item audit inspectors.
- **Dual-Signature Authorization Modal**: Enforces segregation of duties between primary requesting officers and secondary managerial signatories, requiring independent credential authentication, statutory signature meanings, and non-repudiation audit logs.

---

## 4. Technology Stack & Technical Baseline

| Layer | Technologies & Frameworks | Version / Standards |
|:---|:---|:---|
| **Authoritative Backend API** | C#, .NET Web API, Entity Framework Core, Npgsql, SignalR | .NET 8.0, C# 12 |
| **Relational Database** | PostgreSQL, Check Constraints, Partial Indexes | PostgreSQL 17 on Port 5430 |
| **AI Agent Orchestrator** | Python, FastAPI, LangGraph, LangChain Core, Pydantic | Python 3.12, Pydantic v2 |
| **Foundation Models** | Google Gemini (2.5 Flash / Pro), Ollama local fallback | OpenUI Gateway Protocol |
| **Web Operational Portal** | React, TypeScript, Vite, TanStack Query, Framer Motion | React 19, TS 5.9, Vite 8 |
| **Mobile Field Client** | Flutter, Dart, SignalR Core, Flutter Map, LatLong2 | Flutter 3.24+, Dart 3.5+ |
| **GIS & Routing** | OpenRouteService REST API with Haversine geometric fallback | RFC 7946 GeoJSON |
| **Regulatory & Security** | GS1 EPCIS 2.0, EDI 850/856, W3C JSON-LD, 21 CFR Part 11 | ISO/IEC 16022, SHA-256 HMAC |
| **Accessibility & Design** | WCAG 2.2 Level AA, CSS Design Tokens, Linear Dark Shell | WCAG 2.2 AA, Zero Layout Shift |

---

## 5. Repository Topology

```
aserona/
├── backend/                             # Authoritative .NET 8 Web API & Test Suites
│   ├── src/
│   │   ├── Aserona.Api/                 # Web API controllers, middleware, and Program.cs
│   │   ├── Aserona.Application/         # CQRS commands, queries, and business services
│   │   ├── Aserona.Domain/              # Core domain entities, value objects, and events
│   │   └── Aserona.Infrastructure/      # EF Core persistence, PostgreSQL mappings, SignalR hubs
│   └── tests/                           # 661 automated backend tests (100% passing)
│       ├── Aserona.UnitTests/           # Business domain unit tests (319 tests)
│       ├── Aserona.Api.Tests/           # Controller & pipeline tests (205 tests)
│       └── Aserona.IntegrationTests/    # WebApplicationFactory integration tests (137 tests)
├── agent-service/                       # Autonomous Multi-Agent Service (Python 3.12)
│   ├── src/aserona_agents/              # CoordinatorAgent, 4 Specialist Agents, Guardrails, Tools
│   └── tests/                           # Pytest automated verification suite (362 tests)
├── web/                                 # Clinical Coordinator & Manager Web Portal (React 19 / Vite 8)
│   ├── src/
│   │   ├── components/                  # UI primitives (DataTable, BentoCard, PageTransition, Skeletons)
│   │   ├── features/                    # Vertical slices (coordinator, demand, inventory, procurement, redistribution)
│   │   ├── layouts/                     # DashboardLayout (CSS modules, collapsible rail, breadcrumbs)
│   │   ├── pages/                       # TrackingPage, AdminPage, HomePage, DashboardPage, InteropConsole
│   │   └── styles/                      # Unified tokens.css, variables.css, components.css
│   └── src/**/*.test.tsx                # Vitest web test suite (255 tests across 32 files)
├── mobile/                              # Field Officer Mobile Application (Flutter 3.24+)
│   ├── lib/                             # Screens, state management, background GPS, SignalR client
│   └── test/                            # Flutter widget and workflow test suite (93 tests)
├── docs/                                # Technical Architecture & Enterprise Operations Documentation
│   ├── architecture/                    # Architectural blueprints and dataflow specifications
│   ├── database/                        # PostgreSQL relational schema and check constraint documentation
│   ├── setup/                           # Installation and environment configuration guides
│   └── reports/                         # Phase completion reports and quality audit evidence
└── compose.yaml                         # Unified multi-service development orchestration
```

---

## 6. Local Quickstart & Development Setup

### System Prerequisites
- [.NET 8.0 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)
- [Node.js 22+](https://nodejs.org/) and `npm`
- [Python 3.12+](https://www.python.org/)
- [Docker & Docker Compose](https://www.docker.com/)
- [Flutter 3.24+](https://flutter.dev/) (optional, for mobile client development)

### Step 1: Environment Configuration
Copy `.env.example` to `.env` in the repository root:
```bash
cp .env.example .env
```
Ensure database credentials, JWT secret keys, and LLM API keys are populated.

### Step 2: Start Infrastructure via Docker Compose
Launch PostgreSQL 17 on the configured enterprise port (5430):
```bash
docker compose up -d postgres
```

### Step 3: Run the Authoritative Backend API
```bash
cd backend
dotnet restore
dotnet run --project src/Aserona.Api/Aserona.Api.csproj --urls "http://localhost:5050"
```
Swagger OpenAPI documentation will be accessible at: `http://localhost:5050/swagger`

### Step 4: Run the Multi-Agent AI Service
```bash
cd agent-service
python -m venv .venv

# On Windows:
.venv\Scripts\activate
# On macOS/Linux:
source .venv/bin/activate

pip install -r requirements.txt
python -m uvicorn aserona_agents.main:app --host 127.0.0.1 --port 8000 --reload
```
Interactive FastAPI Swagger docs will be accessible at: `http://localhost:8000/docs`

### Step 5: Run the Web Operational Portal
```bash
cd web
npm install --legacy-peer-deps
npm run dev
```
The React 19 web portal will be accessible at: `http://localhost:5173`

---

## 7. Quality Assurance, Test Coverage & Quality Gates

The platform adheres to strict automated testing standards across every subsystem:

| Subsystem | Framework & Target | Executed | Passed | Failed | Status |
|:---|:---|:---:|:---:|:---:|:---|
| **Backend Unit Tests** | xUnit, FluentAssertions (.NET 8.0) | 319 | 319 | 0 | **PASSED** |
| **Backend API Slice Tests** | xUnit, Moq, InMemory EF Core (.NET 8.0) | 205 | 205 | 0 | **PASSED** |
| **Backend Integration Tests** | xUnit, WebApplicationFactory (.NET 8.0) | 137 | 137 | 0 | **PASSED** |
| **AI Agent Service Tests** | Pytest, AnyIO (Python 3.12) | 362 | 362 | 0 | **PASSED** |
| **Web Portal Test Suite** | Vitest, React Testing Library (React 19) | 255 | 255 | 0 | **PASSED** |
| **Mobile Flutter Suite** | Flutter Test, Widget Tester (Flutter 3.24+) | 93 | 93 | 0 | **PASSED** |
| **TOTAL AUTOMATED TESTS** | **All Monorepo Subsystems** | **1,371** | **1,371** | **0** | **100% PASS RATE** |

### Executing Subsystem Test Suites

#### 1. Backend .NET Tests
```bash
dotnet test backend/Aserona.sln
```

#### 2. Web Portal Tests & Linting
```bash
cd web
npm run test -- --run    # Run all 255 Vitest unit and integration tests
npm run lint             # Verify ESLint rules (0 errors)
npm run build            # Verify production Vite compilation (sub-second build)
```

#### 3. AI Agent Tests
```bash
cd agent-service
pytest tests/ -v
```

---

## 8. Regulatory Compliance & Data Integrity

- **US FDA DSCSA / EU FMD**: Supports item-level serialized tracing via GS1 GTIN-14, batch lot numbering, and expiration date encoding.
- **21 CFR Part 11 Electronic Signatures**: Enforces independent dual-signatory approvals with required Meaning of Signature selections, individual password authentications, and SHA-256 HMAC cryptographic sealing.
- **WHO Good Distribution Practice (GDP)**: Automated Mean Kinetic Temperature (MKT) calculations, safe cold-chain corridor telemetry alerts (2°C to 8°C), and auditable disposal logs.
- **WCAG 2.2 Level AA Accessibility**: High-contrast semantic tokens, screen-reader landmark structures (`#main-content`), keyboard navigation focus traps, and reduced-motion preferences.
- **Zero Em-Dash Copy Integrity**: Strict platform-wide documentation and UI copy standards enforcing clean ASCII punctuation.

---

## 9. Provenance, Authorship & Licensing

Aserona was originally established as a collaborative university project under the working title *Aserona* by an engineering team (Arudkumaran V., Sathurstiga S., ILHAM MM, Vaisnavi L.).

This repository represents the independent, audited, professionally rebranded, hardened, and verified enterprise release candidate maintained by **Arudkumaran Vengadeswaran**. The original shared development history is preserved privately for academic verification, historical audit, and IP provenance.

Licensed under the [MIT License](LICENSE).
