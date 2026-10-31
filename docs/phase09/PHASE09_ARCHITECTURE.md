# Phase 09 Architecture Specification: Healthcare Compliance, Traceability & Interoperability

**Status:** ACTIVE  
**Version:** 1.0.0 (Phase 09)  
**Standard References:** GS1 General Specifications, GS1 EPCIS 2.0 / CBV 2.0, ANSI X12 EDI (856, 850, 810, 997), HL7 FHIR R4, RFC 6962 (Merkle Trees), FDA 21 CFR Part 11, US DSCSA (21 U.S.C. § 360eee-1)

---

## 1. Executive Summary

Phase 09 establishes an enterprise-grade healthcare supply-chain interoperability and regulatory compliance architecture for the Aserona Platform. The architecture enables secure, multi-tenant exchange of serialized pharmaceutical unit records, supply-chain custody transitions, electronic purchase and shipment documents, and standards-compliant healthcare resources with external hospital systems, trading partners, and logistics providers.

---

## 2. Layered Architecture Overview

```
+-----------------------------------------------------------------------------------+
|                            External Trading Partners                              |
|   (Hospitals, Regional Distributors, Global Manufacturers, Logistics Carriers)    |
+-----------------------------------------------------------------------------------+
          | (ANSI X12 EDI)                | (EPCIS 2.0 JSON-LD)     | (HL7 FHIR R4)
          v                               v                         v
+-----------------------------------------------------------------------------------+
|                         Aserona Interoperability Gateways                         |
|  - EDI Gateway (X12 856 ASN, 850 PO, 810 INV, 997 FA)                             |
|  - EPCIS 2.0 REST Capture & Query Service (CBV 2.0 Core Vocabularies)             |
|  - HL7 FHIR R4 Facade (SupplyRequest, SupplyDelivery, Location, Organization)     |
+-----------------------------------------------------------------------------------+
                                          |
                                          v
+-----------------------------------------------------------------------------------+
|                         Authoritative ASP.NET Core API                            |
|  - Deterministic Inventory Balance & Reservation Engine                           |
|  - Dual Authorization Engine (Quarantine Disposition & High-Value Transfers)      |
|  - Configurable Compliance Governance (US_FDA, EU_EMA, WHO_GLOBAL Profiles)       |
|  - Cryptographic SHA-256 Audit Hash Chain & Merkle Tree Integrity Engine          |
|  - Pharmaceutical Serialization Ledger (SGTIN-96, SSCC-18, Trade Items)          |
+-----------------------------------------------------------------------------------+
          |                               |                         |
          v                               v                         v
+-------------------+           +-------------------+     +-------------------------+
| PostgreSQL / EF   |           | Python LangGraph  |     | Flutter Mobile Client   |
| Multi-Tenant DB   |           | Agent Service     |     | Industrial 2D Scanning  |
| - TradeItems      |           | - Read-only Tools |     | - GS1 DataMatrix Parser |
| - SerializedUnits |           | - Non-Clinical    |     | - SGTIN & SSCC Decoding |
| - LogisticsUnits  |           | - Explanation     |     | - BLE Cold-Chain Sync   |
| - EpcisEvents     |           |   Grounding       |     | - Offline-First Sync    |
| - AuditHashLedger |           +-------------------+     +-------------------------+
| - EdiTransactions |
+-------------------+
```

---

## 3. Core Subsystems

### 3.1 GS1 Product Identification & Pharmaceutical Serialization
- **Standardized Numerical Identifiers (SNI):** Standardized GTIN-14 normalization, GLN-13 facility/partner location identifiers, and SSCC-18 logistics unit identifiers.
- **Modulo-10 Check Digit Calculation:** Universal GS1 Modulo-10 algorithm with alternating 3/1 weights.
- **SGTIN-96 URN Encoding:** Canonical `urn:epc:id:sgtin:<CompanyPrefix>.<ItemReference>.<SerialNumber>` format.
- **Packaging Hierarchy:** Explicit aggregation and disaggregation of unit packages into cases, cartons, and pallets (`LogisticsUnit`).
- **Physical Verification:** Real-time lookup (`VerifyProductAsync`) verifying authentic serialized units and flagging unknown codes as `SUSPECT`.

### 3.2 GS1 EPCIS 2.0 Event Architecture
- **Event Types:** `ObjectEvent` (commissioning, observation, status transitions), `AggregationEvent` (packing/unpacking logistics containers), and `TransactionEvent` (shipment handover).
- **Core Business Vocabulary (CBV 2.0):** Standard business steps (`commissioning`, `receiving`, `shipping`, `holding`, `destroying`) and dispositions (`active`, `in_transit`, `quarantined`, `recalled`).
- **REST Ingestion & JSON-LD:** Supports standard REST capture (`POST /api/epcis/v2/capture`) and filtering queries (`GET /api/epcis/v2/events`).

### 3.3 Cryptographic Audit Integrity & Merkle Tree Ledger
- **Append-Only Hash Chaining:** Every significant mutation is linked:
  $$H(n) = \text{SHA-256}(H(n-1) \parallel \text{CanonicalAuditRecord}(n))$$
- **Genesis Block Anchor:** Standard anchor hash ensures deterministic verification.
- **Merkle Tree Proofs (RFC 6962):** Calculates Merkle root across audit sequences and validates inclusion proofs in $\mathcal{O}(\log N)$ time.
- **Tamper Detection:** Modifying or deleting historical rows immediately breaks previous-hash pointers and Merkle roots.

### 3.4 ANSI X12 EDI Gateway
- **Packaging Hierarchies:** Complete parsing of ISA, GS, ST, HL loops (Shipment $\to$ Tare/SSCC $\to$ Item/GTIN).
- **Transaction Sets:**
  - `856`: Advance Ship Notice (ASN) with lot, expiry, and serial list.
  - `850`: Purchase Order ingestion and generation.
  - `810`: Commercial Invoice validation.
  - `997`: Functional Acknowledgement (FA) generated deterministically.
- **Physical Receiving Boundary:** EDI 856 ASN updates pre-advice but strictly does **not** mutate physical stock balances until physical optical scanning occurs at the receiving dock.

### 3.5 HL7 FHIR R4 Interoperability
- **Standard Resource Mappings:**
  - `SupplyRequest` $\leftrightarrow$ Internal Replenishment Requests.
  - `SupplyDelivery` $\leftrightarrow$ Outbound and Inbound Deliveries.
  - `Location` $\leftrightarrow$ Facilities (scoped by GS1 GLN).
  - `Organization` $\leftrightarrow$ Suppliers (scoped by GS1 GLN).
  - `AuditEvent` $\leftrightarrow$ Cryptographically chained system audit logs.
- **FHIR REST Endpoints:** Hosted under `/api/fhir/r4/` with standard HTTP verbs and OperationOutcome handling.

### 3.6 Configurable Compliance & Enterprise Governance
- **Dynamic Jurisdiction Profiles:** Configurable per tenant (`US_FDA`, `EU_EMA`, `WHO_GLOBAL`, `CUSTOM`).
- **Deterministic Pre-Execution Evaluation:** Evaluates operations (quarantine release, high-value transfer, commissioning, receiving, dispatch) before execution against active policies.
- **Automated Technical Readiness Assessments:** Evaluates technical capabilities against US DSCSA and FDA 21 CFR Part 11 requirements.
- **Strict Scope Invariant & Regulatory Disclaimer:** The platform provides verifiable technical capabilities and immutable audit trails, but explicitly disclaims turn-key autonomous certification. Legal compliance requires organizational Standard Operating Procedures (SOPs) and authorized deployment validation.

