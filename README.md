# ASERONA: Enterprise Healthcare Supply Coordination & Intelligence Platform

[![Latest Release](https://img.shields.io/github/v/release/arudkumaran19/aserona-healthcare-platform?logo=github&color=blue)](https://github.com/arudkumaran19/aserona-healthcare-platform/releases/latest)
[![Build & Test React Web](https://github.com/arudkumaran19/aserona-healthcare-platform/actions/workflows/web-ci.yml/badge.svg)](https://github.com/arudkumaran19/aserona-healthcare-platform/actions/workflows/web-ci.yml)
[![Backend CI](https://github.com/arudkumaran19/aserona-healthcare-platform/actions/workflows/backend-ci.yml/badge.svg)](https://github.com/arudkumaran19/aserona-healthcare-platform/actions/workflows/backend-ci.yml)
[![Publish Container Images (GHCR)](https://github.com/arudkumaran19/aserona-healthcare-platform/actions/workflows/publish-images.yml/badge.svg)](https://github.com/arudkumaran19/aserona-healthcare-platform/actions/workflows/publish-images.yml)
[![.NET 8.0](https://img.shields.io/badge/.NET-8.0-512BD4?logo=dotnet)](https://dotnet.microsoft.com/)
[![React 19](https://img.shields.io/badge/React-19.0-61DAFB?logo=react)](https://react.dev/)
[![TypeScript 5.9](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![Python 3.12](https://img.shields.io/badge/Python-3.12-3776AB?logo=python)](https://www.python.org/)
[![Flutter 3.24](https://img.shields.io/badge/Flutter-3.24-02569B?logo=flutter)](https://flutter.dev/)
[![PostgreSQL 17](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql)](https://www.postgresql.org/)
[![GHCR Registry](https://img.shields.io/badge/GHCR-Container%20Packages-24292e?logo=github)](GHCR_GUIDE.md)
[![Compliance](https://img.shields.io/badge/Compliance-21%20CFR%20Part%2011%20%7C%20GS1%20EPCIS%202.0-0f766e)](#11-regulatory-compliance-data-governance--security)
[![WCAG](https://img.shields.io/badge/Accessibility-WCAG%202.2%20AA-success)](#11-regulatory-compliance-data-governance--security)
[![Tests](https://img.shields.io/badge/Tests-1%2C371%20Passed-brightgreen)](#10-quality-assurance--automated-test-matrix-1371-tests)

> **Essential supplies. Connected care.**  
> A distributed, fault-tolerant healthcare supply chain management and multi-agent cognitive operations platform engineered for regional hospital networks, central pharmaceutical depots, and healthcare logistics authorities.

---

## Table of Contents
1. [Executive Summary & Enterprise Value Proposition](#1-executive-summary--enterprise-value-proposition)
2. [Problem Statement & Operational Motivation](#2-problem-statement--operational-motivation)
3. [Platform Architecture & Core Subsystems](#3-platform-architecture--core-subsystems)
4. [Autonomous Multi-Agent Cognitive Orchestration](#4-autonomous-multi-agent-cognitive-orchestration)
5. [Enterprise Capabilities: Implemented vs Roadmap](#5-enterprise-capabilities-implemented-vs-roadmap)
6. [Technology Stack & Technical Baseline](#6-technology-stack--technical-baseline)
7. [Repository Topology](#7-repository-topology)
8. [Local Quickstart & Development Setup](#8-local-quickstart--development-setup)
9. [Enterprise Docker & GHCR Distribution](#9-enterprise-docker--ghcr-distribution)
10. [Quality Assurance & Automated Test Matrix (1,371 Tests)](#10-quality-assurance--automated-test-matrix-1371-tests)
11. [Regulatory Compliance, Data Governance & Security](#11-regulatory-compliance-data-governance--security)
12. [Community, Security & Contribution Standards](#12-community-security--contribution-standards)
13. [Platform Ownership, Authorship & Intellectual Property](#13-platform-ownership-authorship--intellectual-property)

---

## 1. Executive Summary & Enterprise Value Proposition

**ASERONA** is an enterprise-grade healthcare supply chain orchestration platform engineered to eliminate regional medicine stockouts, automate inter-facility redistribution logistics, and enforce clinical supply governance across multi-tier hospital networks.

By bridging deterministic healthcare logistics rules with an autonomous multi-agent AI coordination engine, Aserona eliminates manual communication silos, forecasts critical inventory deficits, optimizes multi-node road transfers, and accelerates policy-compliant procurement.

The platform is strictly bounded to an **operational healthcare logistics scope** (inventory levels, transit telemetry, cold-chain compliance, burn rate forecasting, purchase order formulation) and explicitly enforces non-clinical boundaries preventing autonomous medical diagnosis, clinical prescribing, or patient drug substitutions.

---

## 2. Problem Statement & Operational Motivation

Modern healthcare networks face critical operational fractures:
- **Communication Silos**: Hospital facilities operate in isolation, resorting to manual phone calls, disconnected spreadsheets, and delayed requisition forms when facing urgent drug stockouts.
- **Supply-Demand Imbalances**: Surpluses of expiring medication frequently exist at urban tertiary hospitals while rural primary healthcare clinics face life-threatening deficits of the identical medicine.
- **Cold-Chain Spoilage**: Temperature-sensitive biologics and vaccines (requiring 2.0C to 8.0C storage) are vulnerable to undetected thermal excursions during multi-hour transit.
- **Compliance & Audit Overhead**: Regulatory regimes (US FDA DSCSA, 21 CFR Part 11, EU FMD) require rigorous item-level serialization, tamper-evident audit trails, and dual-signatory approvals that overwhelm legacy hospital IT systems.

Aserona solves these challenges through distributed real-time telemetry, automated GIS routing, and a multi-agent AI swarm that identifies surplus stock and formulates policy-compliant redistribution transfers before stockouts occur.

---

## 3. Platform Architecture & Core Subsystems

Aserona is structured as a distributed, high-concurrency micro-services monorepo enforcing strict separation of concerns, transactional persistence, and deterministic business rules.

```mermaid
graph TD
    subgraph Client Tier
        WebClient["Aserona Web Portal (React 19 + TypeScript 5.9 + Vite 8)<br/>High-Density Bento Grid & Linear-Grade Shell"]
        MobileClient["Aserona Mobile App (Flutter 3.24+)<br/>Field Logistics & Offline Telemetry Sync"]
    end

    subgraph Authoritative Gateway & Business Core
        ASPNET["Aserona API Gateway (.NET 8 Web API)<br/>Entity Framework Core 8 + SignalR Real-Time Hubs"]
    end

    subgraph Intelligence & AI Operations
        AgentService["Aserona Multi-Agent Service (FastAPI + LangGraph)<br/>Dynamic Cognitive Mulling Pipeline"]
        LLMProvider["Cognitive Foundation Models<br/>(Google Gemini 2.5 / Local Ollama Engine)"]
    end

    subgraph Persistence & Infrastructure
        Postgres[("PostgreSQL 17 Enterprise Store (Port 5430)<br/>51 Relational Tables + Engine Check Invariants")]
        GIS["OpenRouteService GIS Engine<br/>(Deterministic Spherical Haversine Fallback)"]
    end

    WebClient -->|HTTPS REST & SignalR WebSocket| ASPNET
    MobileClient -->|HTTPS REST & SignalR WebSocket| ASPNET
    ASPNET -->|Npgsql / Distributed Locking| Postgres
    ASPNET -->|Internal Mutual Service Token| AgentService
    AgentService -->|LLM Structured Tool Calling| LLMProvider
    ASPNET -->|GIS Waypoint Telemetry| GIS
```

### Core Architectural Tenets
1. **Authoritative Single Source of Truth**: The ASP.NET Core 8 Web API acts as the authoritative gatekeeper for domain entities, role-based access controls (RBAC/PBAC), and transactional mutations.
2. **Deterministic Database Engine Invariants**: PostgreSQL engine-level check constraints (such as `CK_Deliveries_ValidSource`) and partial unique indexes guarantee source exclusivity and eliminate duplicate active dispatches at the storage layer.
3. **Unified Delivery Pipeline**: Commercial procurement dispatches and peer-to-peer hospital transfers share the single unified `IDeliveryService` state machine, guaranteeing uniform milestone auditing and driver assignment.
4. **Resilient GIS Telemetry**: Dynamic road network routing leverages OpenRouteService with an automatic zero-latency mathematical fallback to spherical Haversine distance calculations when API rate boundaries or network interruptions occur.
5. **Human-in-the-Loop Dialectic Governance**: AI agents generate candidate transfer manifests and purchase orders, but state transitions require explicit, authenticated human authorization.
6. **21 CFR Part 11 Electronic Records**: High-value transactions, hazardous stock adjustments, and emergency transfers enforce dual independent signatures, statutory Meaning of Signature attestations, and SHA-256 HMAC cryptographic audit seals.

---

## 4. Autonomous Multi-Agent Cognitive Orchestration

Aserona incorporates an autonomous specialist agent swarm powered by Python 3.12, FastAPI, and LangGraph:

```mermaid
graph TD
    UserQuery["Clinical Coordinator Prompt / Shortage Event"] --> InputGuard["InputGuard & Non-Clinical Safety Filter"]
    InputGuard --> Coordinator["CoordinatorAgent (LangGraph StateGraph)"]

    subgraph Specialist Swarm
        Coordinator -->|Demand Horizon| Demand["DemandAgent (Forecasts & Run-Rate)"]
        Coordinator -->|Batch Balances| Inventory["InventoryAgent (FEFO Lots & Stock)"]
        Coordinator -->|Replenishment| Procurement["ProcurementAgent (Suppliers & EDI 850)"]
        Coordinator -->|Inter-Hospital Route| Redistribution["RedistributionAgent (GIS Scoring & Transit)"]
    end

    Demand --> Arbiter["Dialectic Consensus & Pareto Optimization"]
    Inventory --> Arbiter
    Procurement --> Arbiter
    Redistribution --> Arbiter

    Arbiter --> Manifest["Staged Change Manifest & Visual Diff"]
    Manifest --> HumanApproval{"Human Manager Sign-Off (21 CFR Part 11)"}
    HumanApproval -->|Approved| BackendMutation["Backend API State Mutation"]
    HumanApproval -->|Rejected| Coordinator
```

### Living Cognitive States
The conversation canvas displays expressive cognitive phase phrasing that mirrors specialist operations:
- **Mulling**: Evaluating regional consumption velocities and facility burn rates.
- **Sleuthing**: Auditing lot serials, GTIN-14 barcodes, and FEFO expiry horizons.
- **Excurring**: Validating cold-chain thermal corridors (2.0C to 8.0C) and Mean Kinetic Temperature.
- **Synthesizing**: Formulating Pareto-optimal redistribution transfers and purchase orders.
- **Validating**: Enforcing non-clinical boundaries, budget limits, and statutory rules.

---

## 5. Enterprise Capabilities: Implemented vs Roadmap

### 5.1 Fully Implemented Capabilities (Verified in Codebase)
- **High-Density Inventory Ledger**: `DataTablePrimitive` with 3-tier selectable density (32px Compact, 40px Normal, 48px Relaxed), column sorting, and instant clinical filtering.
- **Cold-Chain Thermal Corridor Widget**: Continuous telemetry visualization of safe storage bands (2.0C to 8.0C), Mean Kinetic Temperature (MKT), and excursion alarms under WHO GDP standards.
- **GS1 DataMatrix (ISO/IEC 16022) Barcode Card**: Formatted 2D visualizer parsing GTIN-14, expiration dates (YYMMDD), and lot numbers.
- **3-Step Shortage Triage Wizard**: Progressive triage wizard (`Step 1: Medicine & Facility`, `Step 2: Severity & Balances`, `Step 3: Review & Broadcast`) with pre-filled inventory balances.
- **Probabilistic Demand Forecasting**: Recharts visualization rendering forward projections with P10, P50, and P90 uncertainty bands.
- **Live Fleet Tracking HUD**: OpenStreetMap interface displaying vehicle speed, driver identity, cargo temperature, and road waypoints.
- **21 CFR Part 11 Dual-Signature Modal**: Independent credential validation, statutory Meaning of Signature attestations, and SHA-256 HMAC cryptographic audit seals.
- **Regulatory Pavilion & GS1 EPCIS 2.0 JSON-LD Exporter**: Centralized pavilion spanning Jurisdiction Settings, EPCIS Events, EDI Gateway, and Merkle Proof verification.
- **Mobile Field Logistics Client**: Flutter mobile application for driver task acceptance, offline consumption entry, and live GPS telemetry reporting.

### 5.2 Planned Features & Engineering Roadmap
- **Self-Service Supplier Portal Onboarding**: Self-service external vendor registration with automated NMRA pharmaceutical license verification (Phase 02+).
- **Dedicated Warehouse Freight Mobile Views**: Specialized mobile views for freight loading dock teams (Phase 02+).
- **Self-Hosted Routing Engine**: Self-hosted Valhalla or OSRM container inside Docker network for unlimited local road routing without third-party rate limits.
- **Embedded Local Quantized Models**: Packaging GGUF quantized models directly within the agent container via llama.cpp for complete offline self-containment.

---

## 6. Technology Stack & Technical Baseline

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

## 7. Repository Topology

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
│   │   ├── components/ui/               # UI primitives (DataTable, BentoCard, PageTransition, Skeletons)
│   │   ├── features/                    # Vertical slices (coordinator, demand, inventory, procurement, redistribution)
│   │   ├── layouts/                     # DashboardLayout (CSS modules, collapsible rail, breadcrumbs)
│   │   ├── pages/                       # TrackingPage, AdminPage, HomePage, DashboardPage, InteropConsole
│   │   └── styles/                      # Unified tokens.css, variables.css, components.css
│   └── src/**/*.test.tsx                # Vitest web test suite (255 tests across 32 files)
├── mobile/                              # Field Officer Mobile Application (Flutter 3.24+)
│   ├── lib/                             # Screens, state management, background GPS, SignalR client
│   └── test/                            # Flutter widget and workflow test suite (93 tests)
├── docs/                                # Enterprise Documentation & Governance Hub
├── compose.yaml                         # Local development Docker Compose definition
├── compose.staging.yaml                 # Staging multi-container configuration
├── compose.prod.yaml                    # Production topology with parameterized GHCR images
├── compose.ghcr.yaml                    # Pure GHCR deployment manifest (zero build required)
└── tests.py                             # Complete monorepo automated test runner (1,371 tests)
```

---

## 8. Local Quickstart & Development Setup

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

### Step 2: Start PostgreSQL Database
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

## 9. Enterprise Docker & GHCR Distribution

Aserona packages its independently containerizable services into production-hardened images distributed through the GitHub Container Registry (`ghcr.io`).

For detailed instructions on registry authentication, image tags, and configuration, refer to [GHCR_GUIDE.md](GHCR_GUIDE.md).

### Deploy via Production Container Images (Zero Build Required)
```bash
# 1. Pull the pre-built images from GHCR
docker compose -f compose.ghcr.yaml pull

# 2. Launch the entire platform
docker compose -f compose.ghcr.yaml up -d

# 3. Verify running containers and health checks
docker compose -f compose.ghcr.yaml ps
```

---

## 10. Quality Assurance & Automated Test Matrix (1,371 Tests)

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
Execute all automated suites in a single command using the monorepo test runner:
```bash
python tests.py
```
Or execute suites individually:
```bash
# Backend .NET Tests
dotnet test backend/Aserona.sln

# Web Tests, Linter & Build
cd web && npm run test && npm run lint && npm run build

# AI Agent Service Tests
cd agent-service && pytest tests/ -v

# Flutter Mobile Tests
cd mobile && flutter analyze && flutter test
```

---

## 11. Regulatory Compliance, Data Governance & Security

- **US FDA DSCSA / EU FMD**: Supports item-level serialized tracing via GS1 GTIN-14, batch lot numbering, and expiration date encoding.
- **21 CFR Part 11 Electronic Signatures**: Enforces independent dual-signatory approvals with required Meaning of Signature selections, individual password authentications, and SHA-256 HMAC cryptographic sealing.
- **WHO Good Distribution Practice (GDP)**: Automated Mean Kinetic Temperature (MKT) calculations, safe cold-chain corridor telemetry alerts (2.0C to 8.0C), and auditable disposal logs.
- **WCAG 2.2 Level AA Accessibility**: High-contrast semantic tokens, screen-reader landmark structures (`#main-content`), keyboard navigation focus traps, and reduced-motion preferences.
- **Zero Em-Dash Copy Integrity**: Strict platform-wide documentation and UI copy standards enforcing clean ASCII punctuation.

---

## 12. Community, Security & Contribution Standards

- **[CONTRIBUTING.md](CONTRIBUTING.md)**: Coding standards, branch naming conventions, and commit guidelines.
- **[SECURITY.md](SECURITY.md)**: Vulnerability disclosure policies and secrets hygiene.
- **[CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)**: Community standards and inclusive engagement policies.
- **[RELEASE_GUIDE.md](RELEASE_GUIDE.md)**: Semantic versioning, tagging instructions, and release checklists.
- **[GHCR_GUIDE.md](GHCR_GUIDE.md)**: GitHub Container Registry pulling, deployment, and troubleshooting.
- **[CI_CD_GUIDE.md](CI_CD_GUIDE.md)**: Full-pipeline CI/CD architecture and BuildKit layer caching guide.

---

## 13. Platform Ownership, Authorship & Intellectual Property

### Sole Ownership & Architectural Leadership
**ASERONA** is designed, architected, engineered, and solely owned by **Arudkumaran Vengadeswaran**. All proprietary platform source code, multi-agent cognitive orchestration architectures, mathematical optimization formulations, regulatory compliance implementations, and enterprise documentation contained within this repository represent the intellectual property and engineering work of the sole platform owner.

### Enterprise Inquiries & Professional Contact
For enterprise licensing inquiries, institutional deployment pilots, architectural consultations, or regulatory audit demonstrations:
- **Founder, Architect & Sole Owner**: Arudkumaran Vengadeswaran
- **GitHub Profile**: [@arudkumaran19](https://github.com/arudkumaran19)
- **Authoritative Repository**: [https://github.com/arudkumaran19/aserona-healthcare-platform](https://github.com/arudkumaran19/aserona-healthcare-platform)

### Licensing & Rights
This software platform is released under the terms of the [MIT License](LICENSE). All commercial branding, platform naming, product design rights, and enterprise trademarks remain the exclusive property of the platform owner.
