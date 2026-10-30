# Aserona Platform: Application Security Hardening Guide

## 1. Threat Model & Security Posture

Aserona operates under a strict defense-in-depth model compliant with OWASP Top 10 guidelines and healthcare supply confidentiality standards.

### Core Invariants:
1. **Server-Side Authoritative Verification:** No frontend client state or agent recommendation can mutate inventory, approve purchase orders, or release cold-chain quarantines.
2. **Strict Multi-Tenant Isolation:** Enforced via EF Core Global Query Filters at the database engine level. Commercial suppliers cannot query facility balances or other suppliers' orders.
3. **Simulation Boundary Invariance:** All supply-shock simulations execute strictly in-memory or on isolated records tagged `IsSimulatedData = true`. Live operational tables are immutable to simulations.
4. **Non-Clinical Boundary:** The platform provides logistical coordination only; clinical diagnostic decision-making, therapeutic judgment, and prescription substitutions are strictly barred.

---

## 2. Hardened Security Headers

Implemented via `SecurityHeadersMiddleware`:

| Header | Production Value | Purpose |
| :--- | :--- | :--- |
| `X-Content-Type-Options` | `nosniff` | Prevents MIME-type sniffing |
| `X-Frame-Options` | `DENY` | Mitigates Clickjacking attacks |
| `X-XSS-Protection` | `1; mode=block` | Browser XSS filtering |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Protects URI referrer tokens |
| `Permissions-Policy` | `camera=(), microphone=(), payment=()` | Restricts privileged browser APIs |
| `Content-Security-Policy` | `default-src 'self'; script-src 'self'; ...` | Prevents unauthorized script injection |

---

## 3. Rate Limiting Policy

Implemented in ASP.NET Core:
- **Default Global Policy:** Sliding window of 120 requests/minute per client IP.
- **Sensitive Auth Endpoints (`/api/auth/login`):** Strict 10 requests/minute with exponential backoff on repeated failures to prevent credential stuffing.

---

## 4. OpenUI & LLM Security Controls

1. **Strict Component Allowlist:** Only the 16 sanctioned OpenUI archetypes are parsed and rendered. Unknown component names are safely mapped to plain-text markdown fallbacks.
2. **Schema Sanitization:** Pydantic and Zod validate all component props. Dynamic script execution (`eval`, inline `onClick` handlers) is banned.
3. **Prompt Injection Mitigations:** Input delimiters and role-separated system instructions ensure user-supplied queries cannot override system boundaries or leak internal prompts.

