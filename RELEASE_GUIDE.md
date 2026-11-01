# ASERONA Release Management & Versioning Guide

This document establishes the official release engineering and version management standards for the **Aserona Healthcare Supply Coordination & Multi-Agent Intelligence Platform**.

---

## 1. Versioning Specification (Semantic Versioning 2.0.0)

Aserona adheres strictly to Semantic Versioning (`vMAJOR.MINOR.PATCH`):

```
v1.2.3
 ^ ^ ^
 | | +-- PATCH: Backward-compatible bug fixes, security hotfixes, performance tweaks.
 | +---- MINOR: Backward-compatible new features, new agent tools, updated UI capabilities.
 +------ MAJOR: Incompatible API breaks, database schema overhauls, major architectural shifts.
```

### Release Cadence & Tag Format
- Format: `vX.Y.Z` (lowercase `v` followed by standard SemVer numbers, e.g. `v1.0.0`).
- Release Candidates: `vX.Y.Z-rc.1`, `vX.Y.Z-rc.2`.
- Pre-release Development Builds: Automatic commit SHA tagging (`sha-<short>`) published by CI.

---

## 2. Release Preparation Checklist

Before cutting a new production release, complete the following verification steps:

- [ ] **1. Clean Working Tree**: Ensure all feature branches are integrated into `main`.
- [ ] **2. 100% Test Pass Rate**: Execute the complete monorepo test suite:
  ```bash
  python tests.py
  ```
  Ensure all 1,371 automated tests pass across backend, agent service, web, and mobile.
- [ ] **3. Web Production Build Verification**:
  ```bash
  cd web && npm run build
  ```
  Ensure TypeScript compiles with zero errors.
- [ ] **4. Documentation Alignment**: Verify [README.md](README.md), API contracts, and release notes are up to date.
- [ ] **5. Zero Dash Compliance**: Ensure zero em-dash (`\u2014`) or en-dash (`\u2013`) characters exist in release notes.

---

## 3. Step-by-Step Release Execution

### Step 3.1: Create and Push a Version Tag

```bash
# 1. Ensure you are on the main branch with the latest commits
git checkout main
git pull aserona main

# 2. Create an annotated git tag with release notes summary
git tag -a v1.0.0 -m "Release v1.0.0: Enterprise Release Candidate"

# 3. Push the tag to the authoritative remote (aserona)
git push aserona v1.0.0
```

### Step 3.2: Automated Pipeline Trigger
Once pushed, the `Publish Container Images (GHCR)` workflow automatically triggers in GitHub Actions:
1. Validates the release tag.
2. Builds all three service containers using Docker BuildKit.
3. Tags each image with `v1.0.0`, `1.0.0`, `1.0`, `latest`, and `sha-<short>`.
4. Publishes images to `ghcr.io/arudkumaran19/aserona-<service>`.

### Step 3.3: Publish GitHub Release
1. Navigate to `https://github.com/arudkumaran19/aserona-healthcare-platform/releases/new`.
2. Select the existing tag `v1.0.0`.
3. Set the Release Title: `ASERONA v1.0.0: Enterprise Healthcare Coordination Platform`.
4. Copy the release notes template from [`.github/RELEASE_TEMPLATE.md`](.github/RELEASE_TEMPLATE.md).
5. Review the generated changelog and click **Publish release**.

---

## 4. Emergency Patching & Hotfix Workflow

When a critical security vulnerability or cold-chain telemetry defect is identified in production:

1. Create a hotfix branch from the release tag:
   ```bash
   git checkout -b hotfix/v1.0.1 v1.0.0
   ```
2. Apply the fix and add automated regression test cases.
3. Verify test passing:
   ```bash
   python tests.py
   ```
4. Merge hotfix into `main` and `develop`.
5. Tag and push the patch release:
   ```bash
   git tag -a v1.0.1 -m "fix: critical cold-chain MKT calculation boundary condition"
   git push aserona v1.0.1
   ```

---

## 5. Rollback Procedures

If a newly deployed release exhibits unexpected runtime instability:

1. Roll back the Docker Compose deployment to the prior stable tag:
   ```bash
   export IMAGE_TAG=v0.9.9
   docker compose -f compose.ghcr.yaml up -d
   ```
2. Verify container health:
   ```bash
   docker compose -f compose.ghcr.yaml ps
   ```
3. Investigate root cause using application telemetry logs:
   ```bash
   docker compose -f compose.ghcr.yaml logs -f backend
   ```

