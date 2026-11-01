# Aserona Platform: Phase 07 Release Baseline & Repository Integrity

## 1. Executive Baseline Summary

- **Repository:** `arudkumaran19/aserona-healthcare-platform`
- **Current Branch:** `aserona-main` (synchronized with `aserona/main`)
- **Baseline Git Commit:** `e0cff5d` (`docs(operations): document Phase 06 production readiness and operational runbooks`)
- **Release Milestone:** Phase 07  -  Controlled Staging Deployment, Cross-Platform Release Validation & Demonstration Readiness
- **Execution Date:** 2026-10-30

---

## 2. Verified Runtime & SDK Environment

| Runtime / Tool | Verified Version | Configuration Location | CI/CD Pipeline Alignment |
| :--- | :--- | :--- | :--- |
| **.NET SDK** | `8.0.427` | `global.json`, `Aserona.sln` | GitHub Actions `backend-ci.yml` (`8.0.x`) |
| **Python** | `3.12.7` (venv 3.11/3.12 compatible) | `agent-service/pyproject.toml`, `requirements.txt` | GitHub Actions `agent-ci.yml` (`3.11`) |
| **Node.js / npm** | `v24.19.0` / `11.17.0` | `web/package.json` | GitHub Actions `web-ci.yml` (`node: 22`) |
| **Flutter / Dart** | `3.47.5` / `Dart 3.13.4` | `mobile/pubspec.yaml` | GitHub Actions `mobile-ci.yml` (`3.47.5`) |
| **PostgreSQL** | `17.x` | `compose.yaml`, `compose.prod.yaml` | Containerized Alpine Image |

---

## 3. Platform Capabilities Inventory (Phases 01 - 06 Implementation Coverage)

| Capability Domain | Milestone | Architecture Component | Implementation State |
| :--- | :--- | :--- | :--- |
| **Multi-Tenant Scoping & Supplier Portal** | Phase 01 | ASP.NET Core & EF Core Global Filters | Implemented & Enforced |
| **Cognitive Orchestration & Viewport** | Phase 02 | Python LangGraph CoordinatorAgent | Implemented & Tested |
| **OpenUI Generative Adaptive Interface** | Phase 03 | React `AdaptiveResponseRenderer` + OpenUI | Implemented & Tested |
| **Intelligent Supply-Chain Optimisation** | Phase 04 | Expiry Rescue, Safety Stock, Route Planner, ASN Scan | Implemented & Tested |
| **Proactive Intelligence & Supply Exchange**| Phase 05 | Sweeps, Next-Best Action, Simulation, Exchange | Implemented & Tested |
| **Production Readiness & Hardening** | Phase 06 | Non-root containers, Correlation IDs, Runbooks | Implemented, Committed & Pushed |

---

## 4. Test Suite Health at Release Baseline

| Test Category | Suite / Project | Target Passed | Status |
| :--- | :--- | :---: | :---: |
| **Backend Unit Tests** | `backend/tests/Aserona.UnitTests/` | 281 / 281 | **PASSED** |
| **Backend API Integration Tests** | `backend/tests/Aserona.Api.Tests/` | 205 / 205 | **PASSED** |
| **Backend Integration Suite** | `backend/tests/Aserona.IntegrationTests/` | 137 / 137 | **PASSED** |
| **Python Agent Service** | `agent-service/tests/` | 448 / 448 | **PASSED** |
| **React Web Vitest** | `web/src/` | 216 / 216 | **PASSED** |
| **React ESLint** | `web/` | 0 errors | **PASSED** |
| **React Production Build** | `web/` (`vite build`) | 0 errors | **PASSED** |
| **Total Automated Tests** | **All Automated Tiers Combined** | **1,287 / 1,287** | **100% HEALTHY** |

---

## 5. Deployment Prerequisites & Boundary Invariants

1. **Non-Clinical Boundary:** The platform coordinates supply logistics, inventory balances, and mutual assistance redistribution; it rejects medical prescribing, therapeutic judgments, and clinical diagnosis.
2. **Authoritative Backend Authority:** All AI specialist recommendations and OpenUI actions are non-mutating proposals until confirmed by an authenticated, authorized human user via REST endpoints.
3. **Simulation Data Isolation:** Supply-shock simulations run in-memory or on isolated `SimulationRuns` records; live operational tables are immutable to simulations.
4. **Environment Separation:** Local development, automated CI testing, and cloud staging maintain separate configurations and credentials. No production secrets are embedded in source code or container images.

