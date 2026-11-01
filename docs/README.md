# Aserona Platform Documentation

Welcome to the comprehensive engineering documentation and architectural specifications for **Aserona**: the Enterprise Healthcare Supply Coordination & Multi-Agent Intelligence Platform.

This documentation repository provides technical specifications, architectural decision records, regulatory compliance mappings, and operational runbooks governing the platform.

---

## Documentation Index

### 1. Architectural Blueprints & Systems Engineering
- **[Final System Architecture](architecture/final_system_architecture.md)**: High-level architectural specification covering tier separation, cross-boundary communication, and resilience patterns.
- **[Database Context Architecture](architecture/database-context-architecture.md)**: Technical audit and architectural rationale for the dual Entity Framework Core contexts (`ApplicationDbContext` for Core ERP & `AseronaDbContext` for Logistics/Redistribution).
- **[Coordinator Agent & Multi-Agent Specification](architecture/coordinator-agent-spec.md)**: Deep dive into the LangGraph cognitive orchestration graph, specialist agent tools, and guardrails.
- **[Redistribution Subsystem Specification](architecture/redistribution-subsystem-spec.md)**: Complete mathematical and programmatic specification for candidate facility scoring, road routing, and inventory balance retention.
- **[Integration Data Flow](architecture/integration-flow.md)**: SignalR WebSocket pipelines, REST API gateways, and external GIS routing interactions.

### 2. Architectural Decision Records (ADRs)
The `docs/adr/` directory documents key design choices, alternatives evaluated, and compliance impacts:
- **[ADR-002: Frontend Architecture & State Management](adr/ADR-002-react-state.md)**: TanStack Query server-state caching, Context API for global session identity, and CSS Module layout isolation.
- **[ADR-003: Mobile Architecture & State Strategy](adr/ADR-003-flutter-state.md)**: Offline-first Flutter mobile client using Riverpod and BLoC for field dispatch verification.
- **[ADR-004: Multi-Agent AI Orchestration Framework](adr/ADR-004-agent-framework.md)**: FastAPI and LangGraph cognitive graphs bounded by deterministic ASP.NET Core gateway guardrails.
- **[ADR-006: Database & EF Core Strategy](adr/ADR-006-database-strategy.md)**: PostgreSQL 17 relational persistence, code-first migrations, and engine-level check constraints.
- **[ADR-007: Containerization & Deployment Orchestration](adr/ADR-007-deployment.md)**: Docker Compose topologies for local development, staging, and production environments.
- **[ADR-008: Client Responsibility Split](adr/ADR-008-client-responsibility-split.md)**: Segregation of managerial approvals (Web Portal) versus physical custody dispatch execution (Mobile Field Client).

### 3. Database Architecture & Data Invariants
- **[Database Architecture & Relational Schema](database/database_architecture_and_schema.md)**: Exhaustive schema documentation across 51 database tables.
- **[Database Check Constraints & Partial Indexes](database/indexes.md)**: PostgreSQL engine-level guarantees preventing duplicate dispatches and source conflicts.
- **[Entity Relationship Documentation](database/er-diagram.md)**: Structural mapping between facilities, medicines, batches, dispatches, and audit trails.

### 4. Operations, Deployment & Security Runbooks
- **[Release Management & Versioning Guide](../RELEASE_GUIDE.md)**: SemVer 2.0.0 standards, release preparation checklists, tagging workflows, and hotfix rollback playbooks.
- **[GitHub Container Registry (GHCR) Guide](../GHCR_GUIDE.md)**: Container image pulling, authentication, package visibility, and production container orchestration.
- **[CI/CD Pipeline Architecture Guide](../CI_CD_GUIDE.md)**: GitHub Actions workflow triggers, BuildKit layer caching, matrix builds, and security isolation.
- **[Zero-Build Production Compose Manifest](../compose.ghcr.yaml)**: Standalone production Docker Compose specification pulling pre-built GHCR images directly.
- **[Deployment Runbook](operations/deployment_runbook.md)**: Step-by-step instructions for zero-downtime deployment, database migration execution, and container startup ordering.
- **[Monitoring & Alerting](operations/monitoring_and_alerting.md)**: Health check endpoints, SignalR connection telemetry, and Prometheus/Grafana metric definitions.
- **[Backup & Disaster Recovery](operations/backup_and_recovery.md)**: Point-in-time recovery strategies, automated WAL archiving, and failover validation.
- **[Incident Response Playbook](operations/incident_response.md)**: Triage protocols for cold-chain excursions, stockout emergency broadcasts, and network partitioning.
- **[Security Hardening Guide](operations/security_hardening.md)**: Transport Layer Security (TLS 1.3), JWT token rotation, PBAC claim validation, and rate limiting.
- **[Release & Rollback Procedures](operations/release_and_rollback.md)**: Canary deployment verification and database rollback playbooks.

### 5. Multi-Agent Intelligence & Regulated Operations
- **[Dynamic UI Primitives & Living States DSL](phase10/01_dynamic_ui_primitives_dsl.md)**: Dynamic cognitive phrasing (*Mulling*, *Sleuthing*, *Excurring*, *Synthesizing*, *Validating*) and visual telemetry chips.
- **[Cognitive Reasoning & Pareto Engine](phase10/02_cognitive_reasoning_and_pareto_engine.md)**: Multi-objective optimization formulations balancing supply-demand equity across hospital nodes.
- **[Dialectic Consensus & Conflict Arbitration](phase10/03_dialectic_consensus_and_arbitration.md)**: Autonomous arbitration mechanisms balancing donor reserve thresholds against critical recipient deficits.
- **[Staged Change Manifest & Visual Diff](phase10/04_staged_change_manifest_and_visual_diff.md)**: Visual diff and change manifest generation requiring human-in-the-loop sign-off before state mutation.
- **[Event-Driven Foresight & Supply Shock Simulation](phase10/05_event_driven_foresight_and_simulation.md)**: Monte Carlo demand forecasting and simulated supply disruption stress tests.

### 6. Regulatory Traceability & Interoperability
- **[GS1 Identification & DataMatrix Serialization](phase09/PHASE09_GS1_IDENTIFICATION.md)**: GTIN-14, batch lot, and expiration date parsing and visual encoding (ISO/IEC 16022).
- **[GS1 EPCIS 2.0 Implementation Guide](phase09/PHASE09_EPCIS_IMPLEMENTATION.md)**: W3C JSON-LD schema compliance for `ObjectEvent`, `AggregationEvent`, and Merkle proof generation.
- **[EDI 850/856 Integration Gateway](phase09/PHASE09_EDI_INTEGRATION.md)**: Electronic Data Interchange standards for automated supplier purchase orders and advance ship notices.
- **[Cold-Chain BLE & IoT Telemetry](phase08/PHASE08_BLE_TELEMETRY.md)**: Mean Kinetic Temperature (MKT) continuous calculation and GATT thermal sensor ingestion.

### 7. Quality Assurance & Verification Reports
- **[Testing & Quality Assurance Report](reports/testing_and_quality_report.md)**: Verification of the 1,371 automated tests across the monorepo test matrix.
- **[Release Readiness Report](reports/phase10_final_release_readiness_report.md)**: Comprehensive verification of clinical guardrails, sub-second latency, and accessibility.

---

## Repository & Governance
- **Authoritative Repository**: `https://github.com/arudkumaran19/aserona-healthcare-platform`
- **Architect & Platform Owner**: Arudkumaran Vengadeswaran (`arudkumaran19@gmail.com`)
- **License**: MIT License (refer to repository [LICENSE](../LICENSE) file)
