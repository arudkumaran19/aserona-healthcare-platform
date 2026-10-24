# Aserona Proposed Repository Cleanup Manifest

**Document Version:** 1.0.0  
**Generated:** 2026-10-24  
**Audit Branch:** `aserona-main` (Commit: `fe20c74`)  
**Scope:** Repository-wide dead code, duplicate artifacts, obsolete documentation, and residual university headers.

---

## 1. Executive Summary & Policy

This cleanup manifest defines the proposed repository hygiene actions for the independent **Aserona Healthcare Platform** (`arudkumaran19/aserona-healthcare-platform`).

In accordance with mandatory audit rules:
- No file is proposed for deletion solely due to names containing `backup`, `old`, `test`, `migration`, or `Aserona`.
- All deletions are classified into **Tier 1 (Safe, Automated Removal)** and **Tier 2 (Requires Human Decision / Approval)**.
- Every proposed removal is accompanied by exact paths, file sizes, reference-check evidence, rationale, risk assessments, and post-removal regression validation instructions.

---

## 2. Tier 1: Safe, Confirmed Removals (Low Risk)

These candidates have been statically and dynamically verified to have zero runtime dependencies, zero test references, and zero build requirements.

### Category 1A: Root-Level Duplicate and Empty Configuration Files

| Relative Path | Size | Git Status | Rationale | Risk Level | Reference Check Evidence | Post-Removal Validation |
|---|---|---|---|---|---|---|
| `dotnet-tools.json` | 195 B | Tracked | Duplicate of `.config/dotnet-tools.json`. In .NET Core, CLI tools are discovered from `.config/dotnet-tools.json`. Root `dotnet-tools.json` is redundant and can cause tooling confusion. | **Low** | Verified `.config/dotnet-tools.json` contains identical tools (`dotnet-ef`). | Run `dotnet tool restore` and `dotnet build backend/Aserona.sln`. |
| `.editorconfig` | 0 B | Tracked | Empty 0-byte file containing no formatting or linter rules. | **Low** | File has 0 bytes. | Run `dotnet build backend/Aserona.sln` and `npm run lint`. |
| `.gitattributes` | 0 B | Tracked | Empty 0-byte file with no git attribute overrides. | **Low** | File has 0 bytes. | Run `git status`. |

### Category 1B: Empty (0-Byte) Documentation Files

These files are empty skeletons created during early university sprint setups that contain no technical content.

| Relative Path | Size | Git Status | Rationale | Risk Level | Reference Check Evidence | Post-Removal Validation |
|---|---|---|---|---|---|---|
| `docs/adr/ADR-001-stack.md` | 0 B | Tracked | 0-byte placeholder. Replaced by `README.md` and active architecture docs. | **Low** | 0 bytes; not referenced as a content source. | Verify markdown links in `docs/README.md`. |
| `docs/adr/ADR-005-agent-workflow-state.md` | 0 B | Tracked | 0-byte placeholder. State persistence documented in ADR-004 and agent contracts. | **Low** | 0 bytes. | Verify docs build. |
| `docs/agents/coordinator.md` | 0 B | Tracked | 0-byte placeholder. Coordinator architecture documented in `docs/agents/agent-contracts.md`. | **Low** | 0 bytes. | Verify docs build. |
| `docs/agents/demand-agent.md` | 0 B | Tracked | 0-byte placeholder. | **Low** | 0 bytes. | Verify docs build. |
| `docs/agents/procurement-validation-agent.md` | 0 B | Tracked | 0-byte placeholder. | **Low** | 0 bytes. | Verify docs build. |
| `docs/agents/redistribution-agent.md` | 0 B | Tracked | 0-byte placeholder. | **Low** | 0 bytes. | Verify docs build. |
| `docs/agents/safety-rules.md` | 0 B | Tracked | 0-byte placeholder. | **Low** | 0 bytes. | Verify docs build. |
| `docs/architecture/agent-architecture.md` | 0 B | Tracked | 0-byte placeholder. | **Low** | 0 bytes. | Verify docs build. |
| `docs/architecture/component-architecture.md` | 0 B | Tracked | 0-byte placeholder. | **Low** | 0 bytes. | Verify docs build. |
| `docs/architecture/container-architecture.md` | 0 B | Tracked | 0-byte placeholder. Covered in `compose.yaml` and deployment guides. | **Low** | 0 bytes. | Verify docs build. |
| `docs/architecture/system-context.md` | 0 B | Tracked | 0-byte placeholder. | **Low** | 0 bytes. | Verify docs build. |
| `docs/architecture/workflow-state.md` | 0 B | Tracked | 0-byte placeholder. | **Low** | 0 bytes. | Verify docs build. |
| `docs/database/seed-data.md` | 0 B | Tracked | 0-byte placeholder. | **Low** | 0 bytes. | Verify docs build. |
| `docs/deployment/rollback.md` | 0 B | Tracked | 0-byte placeholder. | **Low** | 0 bytes. | Verify docs build. |
| `docs/domain/scope.md` | 0 B | Tracked | 0-byte placeholder. | **Low** | 0 bytes. | Verify docs build. |
| `docs/domain/user-roles.md` | 0 B | Tracked | 0-byte placeholder. | **Low** | 0 bytes. | Verify docs build. |

### Category 1C: Empty and Redundant Web Context Test Documentation

In `web/src/context/testing/`, four 0-byte files exist, and the folder is located improperly within React source code (`web/src/`).

| Relative Path | Size | Git Status | Rationale | Risk Level | Reference Check Evidence | Post-Removal Validation |
|---|---|---|---|---|---|---|
| `web/src/context/testing/agent-evaluation.md` | 0 B | Tracked | 0-byte placeholder inside React source directory. | **Low** | 0 bytes; zero imports in `web/src/`. | Run `npm run build` and `npm test`. |
| `web/src/context/testing/golden-cases.md` | 0 B | Tracked | 0-byte placeholder inside React source directory. | **Low** | 0 bytes; zero imports in `web/src/`. | Run `npm run build` and `npm test`. |
| `web/src/context/testing/performance-plan.md` | 0 B | Tracked | 0-byte placeholder inside React source directory. | **Low** | 0 bytes; zero imports in `web/src/`. | Run `npm run build` and `npm test`. |
| `web/src/context/testing/security-test-plan.md` | 0 B | Tracked | 0-byte placeholder inside React source directory. | **Low** | 0 bytes; zero imports in `web/src/`. | Run `npm run build` and `npm test`. |

---

## 3. Tier 2: Candidates Requiring Human Decision / Approval (Moderate to High Risk)

These items contain historical value, academic context, or architectural documentation. Deleting or moving them requires deliberate architectural consent.

### Candidate 2A: Root-Level Historical Test & Handoff Artifacts

| Relative Path | Size | Git Status | Rationale & Options | Recommended Action | Risk |
|---|---|---|---|---|---|
| `E2E_TEST_REPORT.md` | 19.3 KB | Tracked | **Description**: Historical markdown report of Phase 1 verification tests run on 2026-10-14 for Aserona.<br>**Option 1 (Retain/Archive)**: Move to `docs/history/E2E_TEST_REPORT_20261014.md`.<br>**Option 2 (Delete)**: Superseded by new Aserona test suite reports (`docs/audits/`). | **Move to `docs/history/`** to preserve verification provenance without cluttering repository root. | **Low** |
| `REDISTRIBUTION_INTEGRATION_HANDOFF.md` | 93.4 KB | Tracked | **Description**: Detailed 1,213-line specification of the redistribution subsystem written by Ilham MM on 2026-10-16.<br>**Option 1 (Retain/Archive)**: Move to `docs/architecture/redistribution-subsystem-handoff.md`.<br>**Option 2 (Delete)**: Contains obsolete academic student references, but has in-depth algorithms for candidate facility scoring. | **Move to `docs/architecture/redistribution-subsystem-spec.md`** after sanitizing student IDs, preserving technical routing specs. | **Moderate** |
| `Aserona-Architecture-Blueprint-Final.md` | 110.4 KB | Untracked (Ignored) | **Description**: Comprehensive early architecture blueprint. Untracked and ignored in `.gitignore`.<br>**Option 1**: Keep in `.gitignore` or archive into private documentation.<br>**Option 2**: Remove from disk. | **Leave ignored on disk or archive to private backup**. Do not commit to target repository. | **None** |

### Candidate 2B: Duplicate Deployment Documentation in `docs/deployment/`

| Relative Path | Size | Git Status | Rationale & Options | Recommended Action | Risk |
|---|---|---|---|---|---|
| `docs/deployment/deployment-guide.md` vs `docs/deployment/DEPLOYMENT_GUIDE.md` | 5.5 KB vs 8.5 KB | Tracked | **Conflict**: Duplicate files with lowercase and uppercase names. Windows filesystem is case-insensitive, which can cause git index collision or checkout anomalies on Linux/macOS.<br>`DEPLOYMENT_GUIDE.md` is more comprehensive (8.5 KB). | **Consolidate into `docs/deployment/deployment-guide.md`** (standard lowercase markdown convention) and remove `DEPLOYMENT_GUIDE.md`. | **Low** |
| `docs/deployment/environment-variables.md` vs `docs/deployment/ENVIRONMENT_VARIABLES.md` | 3.4 KB vs 10.4 KB | Tracked | **Conflict**: Duplicate case-variant files. `ENVIRONMENT_VARIABLES.md` (10.4 KB) is the comprehensive version. | **Consolidate into `docs/deployment/environment-variables.md`** and remove `ENVIRONMENT_VARIABLES.md`. | **Low** |

### Candidate 2C: Out-of-Place Test Documentation in `web/src/context/testing/`

| Relative Path | Size | Git Status | Rationale & Options | Recommended Action | Risk |
|---|---|---|---|---|---|
| `web/src/context/testing/test-plan.md` | 7.1 KB | Tracked | **Description**: Academic test plan containing student names and matrices.<br>**Option 1**: Relocate to `docs/testing/legacy-test-plan.md`.<br>**Option 2**: Remove after archiving. | **Move to `docs/testing/legacy-test-plan.md`** and sanitize student IDs. | **Low** |
| `web/src/context/testing/test-cases.md` | 2.7 KB | Tracked | **Description**: Test cases matrix for demand and inventory.<br>**Option 1**: Relocate to `docs/testing/legacy-test-cases.md`.<br>**Option 2**: Remove. | **Move to `docs/testing/legacy-test-cases.md`**. | **Low** |

### Candidate 2D: Academic Header Comments in Web and Mobile Source Code

| Relative Path | Matches | Rationale & Options | Recommended Action | Risk |
|---|---|---|---|---|
| `web/src/components/*.tsx`<br>`web/src/features/demand/*.ts,*.tsx`<br>`web/src/styles/*.css`<br>`mobile/lib/features/demand/...`<br>`mobile/lib/shared/...`<br>`mobile/test/demand/...` | 46 occurrences | **Description**: Header comments stating e.g. `// Sathurstiga S. (IT24103156)` or `// ILHAM MM (IT24103530)`.<br>**Option 1**: Remove academic student IDs from header comments while maintaining module documentation.<br>**Option 2**: Leave untouched. | **Sanitize student ID headers** into clean module descriptions (e.g., `// Aserona Demand & Forecasting Module`). | **Low** (Comments only; zero functional code impact). |

---

## 4. Execution Sequence for Approved Cleanup

1. **Step 1: Low-Risk Removals (Tier 1)**
   - Delete duplicate `dotnet-tools.json` from root.
   - Delete 0-byte `.editorconfig` and `.gitattributes`.
   - Delete 0-byte files in `docs/` and `web/src/context/testing/`.
   - Verify `dotnet build backend/Aserona.sln`, `npm run build`, and `flutter analyze`.

2. **Step 2: Case-Collision Resolution (Tier 2B)**
   - Consolidate `DEPLOYMENT_GUIDE.md` into `deployment-guide.md`.
   - Consolidate `ENVIRONMENT_VARIABLES.md` into `environment-variables.md`.

3. **Step 3: Web Context Test Docs Relocation (Tier 2C)**
   - Move non-empty markdown files from `web/src/context/testing/` to `docs/testing/`.
   - Remove the empty `web/src/context/testing/` directory.

4. **Step 4: Academic Header Sanitization (Tier 2D)**
   - Sanitize remaining student IDs in `web/` and `mobile/` comments.
   - Verify `npm test`, `npm run build`, `npm run lint`, `flutter analyze`, and `flutter test`.

5. **Step 5: Full Regression Validation**
   - Execute all 1,080 tests across Web, Backend, Agent Service, and Mobile.
