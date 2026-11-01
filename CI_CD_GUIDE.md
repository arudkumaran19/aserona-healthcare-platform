# ASERONA CI/CD Automation & Pipeline Architecture Guide

This guide describes the Continuous Integration and Continuous Deployment (CI/CD) infrastructure for the **Aserona Healthcare Supply Coordination Platform**.

---

## 1. CI/CD Pipeline Architecture Overview

Aserona employs a modular, event-driven GitHub Actions pipeline structure designed for rapid feedback, high reliability, and zero deployment leakage:

```
+----------------------------------------------------------------------------------------------------+
|                                    EVENT TRIGGER LAYER                                             |
|                                                                                                    |
|    [ Pull Request to main/develop ]     [ Push to develop/main ]         [ Push Tag v* (Release) ] |
+-------------------+-------------------------------+-----------------------------------+------------+
                    |                               |                                   |
                    v                               v                                   v
+------------------------------------+ +--------------------------------+ +--------------------------+
|       QUALITY VALIDATION GATES     | |      INTEGRATION STAGING       | |   GHCR DISTRIBUTION HUB  |
|                                    | |                                | |                          |
| - Backend CI (661 xUnit Tests)     | | - Subsystem CI Test Matrix     | | - BuildKit Multi-Stage   |
| - Agent CI (362 Pytest Cases)      | | - Docker Image Test Builds     | | - SemVer & SHA Tagging   |
| - Web CI (255 Vitest & ESLint)     | | - Zero Image Push to GHCR      | | - Push to ghcr.io:       |
| - Mobile CI (93 Flutter Tests)     | |                                | |   * aserona-backend      |
| - Dockerfile Build Verification    | |                                | |   * aserona-agent-service|
|   (push: false)                    | |                                | |   * aserona-web          |
+------------------------------------+ +--------------------------------+ +--------------------------+
```

---

## 2. GitHub Actions Workflows Inventory

| Workflow File | Trigger Events | Purpose | Execution Scope |
|:---|:---|:---|:---|
| [backend-ci.yml](.github/workflows/backend-ci.yml) | Push/PR: `backend/**`, `Aserona.sln` | Build .NET 8 solution and execute 661 xUnit tests | Ubuntu Latest, .NET 8.0 SDK |
| [agent-ci.yml](.github/workflows/agent-ci.yml) | Push/PR: `agent-service/**` | Execute 362 Pytest cases with mock LLM safety guardrails | Ubuntu Latest, Python 3.11 |
| [web-ci.yml](.github/workflows/web-ci.yml) | Push/PR: `web/**` | Execute 255 Vitest tests, ESLint, and production Vite compilation | Ubuntu Latest, Node.js 22 |
| [mobile-ci.yml](.github/workflows/mobile-ci.yml) | Push/PR: `mobile/**` | Run Dart static analysis and 93 Flutter widget tests | Ubuntu Latest, Flutter 3.24+ |
| [publish-images.yml](.github/workflows/publish-images.yml) | Push: `tags: ['v*']`, PRs, Manual Dispatch | Build and publish production Docker containers to GHCR | Docker Buildx, BuildKit GHA Cache |

---

## 3. Workflow Behavior by Git Event

### 3.1 Pull Requests (Validation Gate)
- **Goal:** Protect production branches from regression.
- **Actions:**
  - Affected subsystem CI workflows execute immediately.
  - `publish-images.yml` compiles Dockerfiles across all three services using Buildx.
  - Image pushing is explicitly disabled (`push: false`).
  - Pull requests cannot merge if any test suite or Docker build fails.

### 3.2 Pushes to `main` and `develop`
- **Goal:** Verify branch integration integrity.
- **Actions:**
  - Full test suites execute.
  - Docker images compile with layer caching enabled.
  - Production image tags are **not** created or pushed to GHCR, preventing untagged release churn.

### 3.3 Version Tag Pushes (`v*`, e.g. `v1.0.0`)
- **Goal:** Secure production release publication.
- **Actions:**
  - Buildx logs in to GitHub Container Registry using `${{ secrets.GITHUB_TOKEN }}`.
  - Generates Semantic Version tags (`v1.0.0`, `1.0.0`, `1.0`), branch tags, and commit SHA (`sha-<short>`).
  - Publishes `latest` tag exclusively on versioned releases.
  - Pushes images to `ghcr.io/arudkumaran19/aserona-<service>`.

### 3.4 Manual Workflow Dispatch (`workflow_dispatch`)
- **Goal:** Trigger emergency manual packaging without requiring a git tag.
- **Actions:**
  - Can be triggered from GitHub Actions UI.
  - Setting `publish: true` allows authorized maintainers to publish updated images on demand.

---

## 4. Docker BuildKit & Caching Optimization

The `publish-images.yml` workflow leverages Docker BuildKit and GitHub Actions Cache backend (`type=gha`):

- **Scope-Isolated Layer Caching:** Each service maintains its own cache scope (`scope=aserona-backend`, `scope=aserona-agent-service`, `scope=aserona-web`).
- **Cache Mode Max:** Stores intermediate build stages (including multi-stage SDK restore steps) in GitHub Actions cache, reducing subsequent builds from 8+ minutes to under 60 seconds.
- **Parallel Matrix Execution:** All three container services build concurrently across isolated Ubuntu runners (`fail-fast: false`).

---

## 5. Security & Least Privilege Design

1. **Native Token Authentication:** Zero third-party or personal access tokens are stored in repository secrets. Workflows rely solely on the ephemeral, repository-scoped `${{ secrets.GITHUB_TOKEN }}`.
2. **Explicit Permission Declaration:**
   ```yaml
   permissions:
     contents: read
     packages: write
   ```
   Ensures the workflow cannot modify repository code or issue pull requests outside its packaging responsibilities.
3. **Non-Root Runtime Enforcement:**
   - Backend: Runs under `$APP_UID` (non-root standard .NET runtime user).
   - Agent Service: Runs under `appuser:appgroup` (`UID 1000`).
   - Web Portal: Nginx unprivileged Alpine container.

