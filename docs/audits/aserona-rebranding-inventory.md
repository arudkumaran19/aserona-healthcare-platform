# Aserona Rebranding Inventory Report

**Product Name**: Aserona  
**Tagline**: Essential supplies. Connected care.  
**Audit Date**: 2026-10-24  
**Audit Scope**: Repository-wide inventory of all branding, identifiers, paths, configuration, and source references.

---

## 1. Executive Summary

A comprehensive, repository-wide inventory and transformation was performed to completely eliminate all `MediStock` and `medistock` branding (including all casing variants: `MediStock`, `medistock`, `MEDISTOCK`, `Medi Stock`, `Medi_Stock`, `medi-stock`, `medi_stock`) and establish consistent, production-grade **Aserona** branding across all projects, layers, directory paths, and operational artifacts.

Prior to execution, an automated repository inventory scanned all file contents and directory trees. The initial scan discovered:
- **19** file and directory path names containing old branding.
- **451** files containing text, code, configuration, or documentation occurrences.

Following the multi-phase transformation and directory transition:
- **Zero (0)** project-owned file or directory path names contain old branding.
- **Zero (0)** project-owned code, config, documentation, or operational occurrences remain.
- The local repository directory has transitioned to `C:\Users\arudk\Downloads\aserona`.

---

## 2. Directory and File Path Renames

The following project-owned directories and files were systematically renamed to Aserona standards:

| Original Path | Rebranded Aserona Path | Component / Type |
| :--- | :--- | :--- |
| `C:\Users\arudk\Downloads\medistock` | `C:\Users\arudk\Downloads\aserona` | Authoritative Local Repository Root |
| `backend/MediStock.sln` | `backend/Aserona.sln` | .NET 8 Solution File |
| `backend/src/MediStock.Api/` | `backend/src/Aserona.Api/` | Core Web API Project Directory |
| `backend/src/Aserona.Api/MediStock.Api.csproj` | `backend/src/Aserona.Api/Aserona.Api.csproj` | API Project File |
| `backend/src/Aserona.Api/MediStock.Api.http` | `backend/src/Aserona.Api/Aserona.Api.http` | HTTP Client Request Spec |
| `backend/src/Aserona.Api/Middleware/MediStockExceptionHandler.cs` | `backend/src/Aserona.Api/Middleware/AseronaExceptionHandler.cs` | Exception Handling Middleware |
| `backend/tests/MediStock.UnitTests/` | `backend/tests/Aserona.UnitTests/` | Unit Test Directory |
| `backend/tests/Aserona.UnitTests/MediStock.UnitTests.csproj` | `backend/tests/Aserona.UnitTests/Aserona.UnitTests.csproj` | Unit Test Project File |
| `backend/tests/MediStock.IntegrationTests/` | `backend/tests/Aserona.IntegrationTests/` | Integration Test Directory |
| `backend/tests/Aserona.IntegrationTests/MediStock.IntegrationTests.csproj` | `backend/tests/Aserona.IntegrationTests/Aserona.IntegrationTests.csproj` | Integration Test Project File |
| `backend/tests/MediStock.Api.Tests/` | `backend/tests/Aserona.Api.Tests/` | API Test Directory |
| `backend/tests/Aserona.Api.Tests/MediStock.Api.Tests.csproj` | `backend/tests/Aserona.Api.Tests/Aserona.Api.Tests.csproj` | API Test Project File |
| `agent-service/src/medistock_agents/` | `agent-service/src/aserona_agents/` | Python AI Agent Core Package |
| `agent-service/src/medistock_agents.egg-info/` | *Deleted* (regenerated `aserona_agents.egg-info`) | Editable Package Metadata |
| `mobile/integration_test/medistock_workflow_test.dart` | `mobile/integration_test/aserona_workflow_test.dart` | Flutter Integration Test |
| `mobile/android/app/src/main/kotlin/com/example/medistock_mobile/` | *Removed obsolete package* | Obsolete Android Package |
| `mobile/android/app/src/main/kotlin/com/medistock/medistock/` | *Removed obsolete package* | Obsolete Android Package |
| `mobile/android/app/src/main/kotlin/com/aserona/mobile/MainActivity.kt` | *Created* `com.aserona.mobile` | Primary Android MainActivity |
| `MediStock-Architecture-Blueprint-Final.md` | `Aserona-Architecture-Blueprint-Final.md` | Architecture Blueprint |
| `mobile/medistock_mobile.iml` | `mobile/aserona_mobile.iml` | IDE Module File |
| `mobile/android/medistock_mobile_android.iml` | `mobile/android/aserona_mobile_android.iml` | IDE Module File |
| `.idea/medistock.iml` | `.idea/aserona.iml` | IDE Module File |

---

## 3. Configuration & Identifier Transformations

### 3.1 Backend (.NET 8 C#)
- **Namespaces**: All namespaces renamed from `MediStock.Api.*`, `MediStock.UnitTests.*`, `MediStock.IntegrationTests.*`, and `MediStock.Api.Tests.*` to `Aserona.Api.*`, `Aserona.UnitTests.*`, `Aserona.IntegrationTests.*`, and `Aserona.Api.Tests.*`.
- **Database Context**: Authoritative unified `AseronaDbContext` replaces old references to `ApplicationDbContext` and `MediStockDbContext`.
- **JWT Issuer & Audience**: `Aserona.Api` and `Aserona.Client`.
- **Docker Image & Binary**: Container builds and publishes `Aserona.Api.dll`.

### 3.2 AI Agent Service (Python 3.12 / LangGraph)
- **Package Name**: Renamed to `aserona_agents` in `pyproject.toml` and installed via `pip install -e .` as `aserona-agents-1.0.0`.
- **Module Imports**: All imports updated to `from aserona_agents.* import ...`.
- **Environment Variables**:
  - `ASERONA_API_BASE_URL` (deprecated fallback `MEDISTOCK_API_BASE_URL` purged).
  - `ASERONA_JWT_TOKEN`
  - `ASERONA_AGENT_LOGIN_PASSWORD`
  - `AGENT_SERVICE_TOKEN=aserona-internal-service-token-secret-key-32bytes`

### 3.3 Web Operational Portal (React 19 / TypeScript / Vite)
- **Package Name**: `aserona-web` in `package.json`.
- **Local Storage Keys**:
  - `aserona_user`
  - `aserona_access_token`
  - `aserona_refresh_token`
  - `aserona_global_sidebar_collapsed`
  - `aserona_agent_last_result`
  - `aserona_agent_last_prompt`
- **Custom DOM Events**:
  - `aserona:approval-updated`
  - `aserona:workflow-approved`
- **Export Filenames**:
  - `aserona-catalogue-{date}.csv`
  - `aserona-audit-log-{date}.csv`
- **Branding Constants**: Application title `Aserona`, Tagline `Essential supplies. Connected care.`

### 3.4 Mobile Field Application (Flutter / Dart / Android)
- **Package Identifier**: `name: aserona_mobile` in `pubspec.yaml`.
- **Package Imports**: `package:aserona_mobile/...` across all screens, models, services, and tests.
- **Android Manifest & Gradle**:
  - `namespace = "com.aserona.mobile"`
  - `applicationId = "com.aserona.mobile"`
  - Kotlin package: `package com.aserona.mobile` in `MainActivity.kt`.
- **Web PWA Assets**:
  - `manifest.json`: `"name": "aserona_mobile"`, `"short_name": "aserona_mobile"`.
  - `index.html`: `<title>aserona_mobile</title>`, `<meta name="apple-mobile-web-app-title" content="aserona_mobile">`.

---

## 4. Verification Inventory Status

| Subsystem | Test Command | Results | Pass Rate | Old Brand Matches |
| :--- | :--- | :--- | :--- | :--- |
| **Backend Unit Tests** | `dotnet test backend/tests/Aserona.UnitTests/` | 232 passed | 100% | 0 |
| **Backend API Tests** | `dotnet test backend/tests/Aserona.Api.Tests/` | 169 passed | 100% | 0 |
| **Backend Integration Tests** | `dotnet test backend/tests/Aserona.IntegrationTests/` | 130 passed | 100% | 0 |
| **AI Agent Service Tests** | `pytest tests` | 247 passed | 100% | 0 |
| **Web Frontend Tests** | `npm test -- --run` | 210 passed (24 files) | 100% | 0 |
| **Mobile Tests & Lint** | `flutter analyze` & `flutter test` | 92 passed, 0 lint errors | 100% | 0 |
| **Total Automated Tests** | `python tests.py` | **1,080 passed** | **100%** | **0** |
