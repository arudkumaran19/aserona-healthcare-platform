# Phase 07: CI/CD Pipeline Release Validation

**Project:** Aserona Healthcare Supply Coordination Platform  
**Phase:** 07 (Controlled Staging Deployment, Cross-Platform Release Validation & Demonstration Readiness)  
**Date:** 2026-10-30  
**Branch:** `aserona-main`  
**Tracking Remote:** `aserona/main`  

---

## 1. Executive Summary

This document validates the continuous integration and deployment (CI/CD) pipelines across all four architectural tiers of the Aserona monorepo. The automation workflows are defined in `.github/workflows/` and cover backend services, Python AI agent intelligence, React web frontend, and Flutter cross-platform mobile application.

Every pull request and push to protected branches triggers automated verification of dependency resolution, static analysis / linting, compilation, and automated test execution across 1,380 active test cases.

---

## 2. GitHub Actions CI Matrix Overview

| Workflow | Configuration File | Target Tier | Runtimes / SDKs | Automated Steps | Test Count |
|---|---|---|---|---|---|
| **Backend CI** | `.github/workflows/backend-ci.yml` | ASP.NET Core Web API | Ubuntu, .NET SDK `8.0.x` | Checkout, Setup .NET, Restore, Build (`Release`), Run xUnit Tests (`test-results.trx`), Upload TRX artifact | 623 |
| **Agent Service CI** | `.github/workflows/agent-ci.yml` | Python FastAPI + LangGraph | Ubuntu, Python `3.11` | Checkout, Setup Python, Cache pip, Upgrade pip, Install dependencies, Run pytest (mock LLM, offline mode) | 448 |
| **Web App CI** | `.github/workflows/web-ci.yml` | React + TypeScript + Vite | Ubuntu, Node.js `22.x` | Checkout, Setup Node.js, `npm ci --legacy-peer-deps`, `npm run test` (Vitest), `npm run lint`, `npm run build` | 216 |
| **Mobile App CI** | `.github/workflows/mobile-ci.yml` | Flutter + Dart Mobile App | Ubuntu, Temurin Java 17, Flutter `3.47.5` | Checkout, Setup Java 17, Setup Flutter (`stable`), `flutter pub get`, `flutter analyze`, `flutter test` | 93 |
| **Total Automated Coverage** | **4 Workflows** | **All 4 Tiers** | **Cross-Platform Matrix** | **Lint + Build + Full Test Execution** | **1,380 Tests** |

---

## 3. Tier-by-Tier Pipeline Specifications

### 3.1 Backend CI (`backend-ci.yml`)
- **Triggers:** Push & PR on `main`, `develop`, `feature/**` touching `backend/**`, `Aserona.sln`, `backend/Aserona.sln`, `.github/workflows/backend-ci.yml`. Manual dispatch supported.
- **Execution Environment:** `ubuntu-latest`.
- **SDK Pinned:** .NET `8.0.x`.
- **Validation Pipeline:**
  1. `dotnet restore ./backend/Aserona.sln`: Resolves all NuGet packages across 6 solution projects.
  2. `dotnet build ./backend/Aserona.sln --no-restore --configuration Release`: Asserts zero compilation errors.
  3. `dotnet test ./backend/Aserona.sln --no-build --configuration Release --logger "trx;LogFileName=test-results.trx"`:
     - 281 Unit Tests in `Aserona.UnitTests`
     - 205 API Tests in `Aserona.Api.Tests`
     - 137 Integration Tests in `Aserona.IntegrationTests`
     - Total: 623 passing tests.
  4. Publishes test artifacts to GitHub Actions via `actions/upload-artifact@v4`.

### 3.2 Agent Service CI (`agent-ci.yml`)
- **Triggers:** Push & PR on `main`, `develop`, `feature/**` touching `agent-service/**`, `.github/workflows/agent-ci.yml`. Manual dispatch supported.
- **Execution Environment:** `ubuntu-latest`.
- **SDK Pinned:** Python `3.11`.
- **Offline / Deterministic Test Boundary:**
  - `LLM_PROVIDER: mock`
  - `DEMAND_AGENT_REASONING: "false"`
  - `JWT_SIGNING_KEY`: deterministic 32-byte test secret.
  - Zero external cloud/API dependencies required during CI run.
- **Validation Pipeline:**
  1. Setup Python 3.11 with `cache: pip`.
  2. `pip install -r requirements.txt pytest-asyncio`.
  3. `python -m pytest tests --verbosity=2`:
     - 448 passing unit, integration, graph routing, and OpenUI streaming tests.
     - Enforces LangGraph state machine invariants, correlation headers, and proactive sweep rules.

### 3.3 Web App CI (`web-ci.yml`)
- **Triggers:** Push & PR on `main`, `develop`, `feature/**` touching `web/**`, `.github/workflows/web-ci.yml`.
- **Execution Environment:** `ubuntu-latest` with Node.js matrix `[22]`.
- **Validation Pipeline:**
  1. `npm ci --legacy-peer-deps`: Deterministic dependency installation from `package-lock.json`.
  2. `npm run test`: Executes 216 Vitest tests across 26 test files (components, contexts, hooks, OpenUI renderers, pages).
  3. `npm run lint`: ESLint execution validating TypeScript strictness and accessibility compliance (0 errors).
  4. `npm run build`: Vite production bundle compilation asserting clean chunks and zero bundle errors.

### 3.4 Mobile App CI (`mobile-ci.yml`)
- **Triggers:** Push & PR on `main`, `develop`, `feature/**` touching `mobile/**`, `.github/workflows/mobile-ci.yml`.
- **Execution Environment:** `ubuntu-latest`.
- **Toolchain Pinned:** Eclipse Temurin Java `17`, Flutter `3.47.5` (`stable`).
- **Validation Pipeline:**
  1. `flutter pub get`: Resolves all Flutter/Dart dependencies from `pubspec.lock`.
  2. `flutter analyze`: Static analysis asserting 0 errors, warnings, or linter violations.
  3. `flutter test`: Executes 93 widget and unit tests covering screens, routing, offline sync, secure token storage, and state management.

---

## 4. Pipeline Execution Matrix & Staging Environment Gating

```mermaid
flowchart TD
    PR[Developer Pull Request or Branch Push] --> Trigger{Changed Paths}
    
    Trigger -->|backend/**| B_CI[Backend CI: .NET 8]
    Trigger -->|agent-service/**| A_CI[Agent CI: Python 3.11]
    Trigger -->|web/**| W_CI[Web CI: Node 22 / Vite]
    Trigger -->|mobile/**| M_CI[Mobile CI: Flutter 3.47.5]
    
    B_CI -->|623 Tests Pass| Gate[Pre-Deployment Quality Gate]
    A_CI -->|448 Tests Pass| Gate
    W_CI -->|216 Tests Pass & Lint| Gate
    M_CI -->|93 Tests Pass & Analyze| Gate
    
    Gate --> Artifacts[Package Release Artifacts]
    Artifacts --> StagingCompose[Controlled Staging Release: compose.staging.yaml]
    Artifacts --> APK[Release APK: app-release.apk]
```

---

## 5. Branch Protection & Release Promotion Governance

1. **Required Status Checks:**
   - All four CI checks (`build-and-test`, `test`, `build-and-test`, `analyze-and-test`) must succeed prior to merging into `aserona-main` or `main`.
2. **Deterministic Version Pinning:**
   - .NET: 8.0
   - Python: 3.11 / 3.12
   - Node: 22
   - Flutter: 3.47.5
3. **Staging Promotion Safeguard:**
   - Direct pushing to staging containers without clean CI run is prohibited.
   - Staging orchestration is isolated via `compose.staging.yaml` using reproducible non-root container images.

