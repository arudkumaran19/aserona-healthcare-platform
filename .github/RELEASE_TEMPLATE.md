# ASERONA Release vX.Y.Z

> **Release Version:** `vX.Y.Z`  
> **Target Environment:** Production / Staging  
> **Distribution:** GitHub Packages (GHCR)  
> **Quality Gate:** 1,371 Automated Tests Passed (100% Pass Rate)  

---

## 1. Release Overview
<!-- Provide an executive summary of this release, its primary goals, and key operational improvements. -->

Aserona Healthcare Platform version `vX.Y.Z` introduces...

---

## 2. What's Changed

### New Features & Enhancements
- **Multi-Agent Coordination:** <!-- Detail new agent capabilities, tools, or reasoning enhancements -->
- **Clinical Web Portal:** <!-- Detail UI/UX additions, Bento cards, high-density table enhancements -->
- **Mobile Field Operations:** <!-- Detail logistics tracking, BLE telemetry, or offline features -->
- **Authoritative Backend:** <!-- Detail API endpoints, EF Core queries, or database invariants -->

### Regulatory, Security & Compliance Updates
- **US FDA DSCSA / EU FMD:** <!-- Detail GS1 DataMatrix, GTIN-14, or serialization updates -->
- **21 CFR Part 11:** <!-- Detail dual-signatory approvals or HMAC-SHA256 audit updates -->
- **WHO Good Distribution Practice (GDP):** <!-- Detail cold-chain 2.0C to 8.0C corridor or MKT telemetry updates -->

### Bug Fixes & Resiliency Improvements
- **Fix:** <!-- Description of resolved issue and affected component -->

### Breaking Changes & Migration Notes
<!-- Document any breaking schema changes, database migrations, or environment variable requirements. Write "None" if backward-compatible. -->
- **None** (Fully backward-compatible release).

---

## 3. Container Images (GitHub Container Registry)

This release publishes verified, production-hardened container images to GitHub Packages (GHCR):

| Service | Image Reference | Digest / Tag |
|:---|:---|:---|
| **Authoritative Backend** | `ghcr.io/arudkumaran19/aserona-backend:vX.Y.Z` | `vX.Y.Z`, `latest` |
| **Agentic AI Service** | `ghcr.io/arudkumaran19/aserona-agent-service:vX.Y.Z` | `vX.Y.Z`, `latest` |
| **Web Operational Portal** | `ghcr.io/arudkumaran19/aserona-web:vX.Y.Z` | `vX.Y.Z`, `latest` |
| **Database** | `postgres:17-alpine` | Official upstream image |

---

## 4. Verification Evidence & Quality Gates

| Verification Suite | Target Framework | Tests Run | Result |
|:---|:---|:---:|:---:|
| **Backend Unit Tests** | .NET 8 / xUnit | 319 | **PASSED** |
| **Backend API Tests** | .NET 8 / InMemory | 205 | **PASSED** |
| **Backend Integration Tests** | .NET 8 / WebApplicationFactory | 137 | **PASSED** |
| **AI Agent Service Tests** | Python 3.12 / Pytest | 362 | **PASSED** |
| **Web Portal Test Suite** | React 19 / Vitest | 255 | **PASSED** |
| **Mobile Flutter Suite** | Flutter 3.24+ / Flutter Test | 93 | **PASSED** |
| **TOTAL AUTOMATED TESTS** | **All Monorepo Subsystems** | **1,371** | **100% PASS** |

---

## 5. Deployment Instructions

### Pull Images from GHCR
```bash
echo $CR_PAT | docker login ghcr.io -u <GITHUB_USERNAME> --password-stdin

docker pull ghcr.io/arudkumaran19/aserona-backend:vX.Y.Z
docker pull ghcr.io/arudkumaran19/aserona-agent-service:vX.Y.Z
docker pull ghcr.io/arudkumaran19/aserona-web:vX.Y.Z
```

### Deploy via Production Docker Compose
```bash
# 1. Export target release version
export IMAGE_TAG=vX.Y.Z

# 2. Run database migrations and start services
docker compose -f compose.ghcr.yaml up -d
```

---

## 6. Known Limitations
<!-- Document any non-blocking constraints, environmental boundaries, or planned post-release items. -->
- Road network routing falls back to deterministic spherical Haversine calculations when external OpenRouteService rate limits are encountered.

