# Contributing to Aserona

Thank you for your interest in contributing to **Aserona** — the Healthcare Supply Coordination Platform.

This guide outlines our development standards, branching strategies, and testing requirements for contributors and maintainers.

---

## 1. Code of Conduct

All contributors are expected to uphold a professional, respectful, and collaborative environment.

---

## 2. Architecture Principles

1. **Deterministic Backend Authority**: The ASP.NET Core backend is the authoritative source for all business rules, inventory mutations, and access control.
2. **Stateless AI Specialization**: The Python multi-agent service operates statelessly. All persisted workflow data is recorded in the PostgreSQL database through the backend API.
3. **Zero Secrets in Version Control**: Never commit `.env` files, API keys, private certificates, or JWT signing keys. Always use `.env.example` as a template.
4. **Preserve Compatibility**: Avoid breaking database schemas, public API routes, or SignalR hub events without corresponding migration strategies.

---

## 3. Solo & Team Development Workflow

### Branching Convention
- `main`: Production release branch. Must always build cleanly and pass all test suites.
- `develop`: Primary integration branch for active staging.
- `feat/<topic>`: New features.
- `fix/<issue>`: Bug and regression fixes.
- `refactor/<subsystem>`: Structural improvements with zero behavior changes.
- `chore/<task>`: Dependency updates, CI adjustments, tooling.

### Commit Messages
Follow the Conventional Commits specification:
```
feat(demand): add exponential smoothing forecast fallback
fix(transfers): prevent duplicate dispatch on double click
test(agents): add test cases for multi-item replenishment
docs(arch): update database context architecture guide
```

---

## 4. Verification Requirements Before Submitting Changes

Every change must pass the automated test suites of the affected subsystems:

```bash
# 1. Backend tests
dotnet test backend/MediStock.sln

# 2. Web tests & build
cd web && npm test && npm run build

# 3. Agent service tests
cd agent-service && pytest tests

# 4. Mobile tests & analysis
cd mobile && flutter analyze && flutter test
```

---

## 5. Security Reporting

Please refer to [SECURITY.md](SECURITY.md) for vulnerability disclosure protocols.
