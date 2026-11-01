# Aserona Platform: Known Limitations & Future Work
## Operational Boundaries, Free-Tier Constraints & Roadmap

**Document Version:** 1.0.0 (Release Candidate)  
**System:** Aserona Healthcare Supply Coordination Platform  
**Target Release:** Enterprise Release Candidate (v1.0.0)  
**Author:** Principal Software Architect & QA Lead  

---

### 1. Document Scope & Honesty Principle

In accordance with Phase 10 engineering standards, this document establishes a rigorous distinction between **verified implemented capabilities** and **future enhancements**. No planned or aspirational feature is described as implemented.

---

### 2. Environmental & Third-Party Service Limitations

#### 2.1 External Road Routing (OpenRouteService)
- **Constraint:** The OpenRouteService (ORS) public API tier enforces rate limits (40 requests/minute, 2,000 requests/day).
- **Implemented Mitigation:** When the ORS API key is missing, network latency occurs, or HTTP 429/504 responses are returned, the backend automatically invokes `RoutingService.CalculateHaversineFallback`.
- **Limitation:** Haversine fallback uses straight-line great-circle distance multiplied by a Sri Lankan road circuity factor (`1.30`) and assumes an average speed of 40 km/h. While deterministic and non-blocking, it does not reflect live traffic congestion or road closures.
- **Future Work:** Deploy a dedicated self-hosted Valhalla or OSRM routing container within the Aserona internal Docker network for unlimited local road routing.

#### 2.2 LLM Providers & Quota Boundaries
- **Constraint:** Cloud LLM providers (Google Gemini) enforce tokens-per-minute (TPM) and requests-per-minute (RPM) quotas on free and standard tiers.
- **Implemented Mitigation:** Aserona implements a 4-tier provider fallback hierarchy (`GEMINI_API_KEY` -> `GEMINI_API_KEY_SECONDARY` -> `GEMINI_API_KEY_TERTIARY` -> local Ollama `llama3.2` -> deterministic mock mode).
- **Limitation:** In offline environments or during total cloud provider outages where local Ollama is not pre-installed, complex natural language multi-agent synthesis reverts to deterministic mock execution.
- **Future Work:** Package quantized GGUF models directly within the agent-service container using llama.cpp for complete offline self-containment.

#### 2.3 Local Docker Daemon on Windows 11
- **Constraint:** On Windows development environments, Docker Desktop requires the WSL2 subsystem and user desktop session to be initialized after machine reboot.
- **Implemented Mitigation:** Monorepo test suites and CI workflows run in memory using EF Core InMemory and mocks, allowing all 1,371 automated tests across backend, agent, web, and mobile to execute independently of Docker.
- **Future Work:** Provide a systemd Linux deployment manifest for production servers where PostgreSQL runs as an uninterrupted daemon.

---

### 3. Domain & Architectural Scope Boundaries

#### 3.1 Non-Clinical Healthcare Logistics Boundary
- **Core Principle:** Aserona is strictly an **operational supply coordination platform**. It is explicitly not a clinical diagnostic system or electronic health record (EHR).
- **Boundary Safeguard:** The AI Agent `InputGuard` strictly rejects queries regarding patient clinical diagnosis, disease treatment, prescription advice, or patient-specific drug substitution.
- **Permanent Policy:** This is a permanent ethical design boundary and will not be altered in future releases.

#### 3.2 Human-in-the-Loop Approval Thresholds
- **Current Capability:** All purchase orders and inter-facility stock transfers require explicit human approval via the Web Management Portal. The AI CoordinatorAgent proposes actions but cannot autonomously commit financial expenditures or alter database inventory balances without human sign-off.
- **Future Work:** Add configurable policy-based auto-approval rules for low-value, urgent emergency transfers under strict monetary caps (e.g. transfers under $100 for life-saving medicines).

---

### 4. Technical Debt & Compiler Warnings Review

#### 4.1 Nullable Reference Compiler Warnings
- **Status:** The ASP.NET Core solution builds cleanly with 0 errors and 21 compiler warnings (`CS8602`, `CS8601`, `CS8600`, `CS0219`).
- **Nature:** Non-breaking C# nullability annotations on Identity `ClaimsPrincipal` references and DTO initializers.
- **Assessment:** Zero runtime impact. Documented as P3 non-critical cleanup for post-release maintenance.

#### 4.2 Web Frontend Chunk Size Optimization
- **Status:** The production web bundle (`npm run build`) builds cleanly in 4.09s with 0 errors. Vite generates an informational warning that `index.js` exceeds 500 kB (1.8 MB uncompressed, 491 kB gzipped).
- **Assessment:** Does not impact functionality or correctness.
- **Future Work:** Implement route-level code splitting using `React.lazy()` and dynamic imports for secondary views (`TrackingPage`, `AdminPage`).

#### 4.3 Supplier Provisioning & Mobile Surface Boundaries (Phase 01 Scope)
- **Current Capability:** In Phase 01, supplier organizations and officer credentials are administrative-provisioned with relational check constraint isolation (`CK_User_TenantExclusivity`). The Supplier Collaboration Portal is implemented as a desktop/tablet responsive web application.
- **Future Work (Phase 02+):**
  - Self-service external supplier registration portal with NMRA pharmaceutical license verification and automated approval workflows.
  - Dedicated mobile application views for supplier dispatch and warehouse loading teams.

---

### 5. Future Engineering Roadmap (Post-Release)

1. **Phase 02 (Upcoming - Enterprise Supplier Lifecycle & Multi-Facility Governance):**
   - Self-service supplier onboarding with document vault for NMRA certifications.
   - Dynamic supplier performance scorecards (fill rate, on-time delivery %, shelf-life compliance).
   - Dedicated warehouse dispatch views on mobile for freight handlers.
2. **Phase 11 (Proposed - Cloud Operations & Production Infrastructure):**
   - Kubernetes Helm charts for auto-scaling agent and API workloads.
   - Off-site automated continuous database WAL archiving to S3/R2 storage.
   - Multi-tenant hospital network federation.
3. **Phase 12 (Proposed - Advanced IoT Telemetry):**
   - Cold-chain temperature and humidity sensor integration into the `Deliveries` schema.
   - Hardware GPS OBD-II tracker ingestion via MQTT broker.
4. **Phase 13 (Proposed - Mobile Offline Synchronization):**
   - SQLite / Drift offline caching for field officer mobile clients operating in areas with zero cellular reception, synchronizing with SignalR upon reconnect.
