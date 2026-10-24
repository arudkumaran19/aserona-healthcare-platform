# Aserona Platform Documentation

Welcome to the internal engineering documentation for **Aserona — Healthcare Supply Coordination Platform**.

---

## Documentation Index

### 1. Architecture & Design
- **[Database Context Architecture](architecture/database-context-architecture.md)**: In-depth audit and justification of the dual Entity Framework Core contexts (`ApplicationDbContext` for Core ERP & `MediStockDbContext` for Logistics/Redistribution).

### 2. Architectural Decision Records (ADRs)
The `docs/adr/` directory contains key design and technology decisions:
- **[ADR-001: Technology Stack Selection](adr/ADR-001-stack.md)**: ASP.NET Core 8, PostgreSQL 17, React 19, Flutter 3.29, Python FastAPI / LangGraph.
- **[ADR-002: Frontend Architecture & State](adr/ADR-002-react-state.md)**: TanStack Query + Context API for clinical coordinator workflows.
- **[ADR-003: Mobile Architecture](adr/ADR-003-flutter-architecture.md)**: Flutter Riverpod & BLoC state patterns for offline-capable field tasks.
- **[ADR-004: Multi-Agent AI Framework](adr/ADR-004-agent-framework.md)**: LangGraph state graphs with deterministic ASP.NET Core gateway guards.
- **[ADR-005: Agent State Persistence](adr/ADR-005-agent-state-persistence.md)**: PostgreSQL relational tracking for agent execution traces and human-in-the-loop approvals.
- **[ADR-006: Database & EF Core Strategy](adr/ADR-006-database-strategy.md)**: Code-first EF Core migrations and transactional safety.
- **[ADR-007: Deployment & Containerization](adr/ADR-007-deployment-strategy.md)**: Docker Compose orchestration and environment boundary controls.
- **[ADR-008: Client Responsibility Split](adr/ADR-008-client-split.md)**: Managerial approvals via web portal vs physical field execution via mobile app.

---

## Core Repositories & Contacts
- **Primary Product Repository**: `https://github.com/arudkumaran19/aserona-healthcare-platform`
- **Lead Maintainer**: Arudkumaran Vengadeswaran (`arudkumaran19@gmail.com`)
