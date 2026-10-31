# Phase 09: Configurable Compliance & Enterprise Governance

**Status:** IMPLEMENTED  
**Version:** 1.0.0 (Phase 09)  
**Standard References:** US DSCSA (21 U.S.C. § 360eee-1), FDA 21 CFR Part 11, EU Falsified Medicines Directive (2011/62/EU), WHO Good Storage and Distribution Practices (GSP)  

---

## 1. Architectural Overview

Pharmaceutical compliance mandates vary significantly across international markets and healthcare operating tiers. Hardcoding US DSCSA rules or EU FMD serialization logic globally creates operational friction in humanitarian, developing world, or regional non-serialized healthcare workflows.

Phase 09 establishes a **Configurable Compliance Governance Architecture** (`Aserona.Api.Features.Compliance.Governance`):
1. **Dynamic Jurisdiction Profiles:** Configurable per tenant and jurisdiction (`US_FDA`, `EU_EMA`, `WHO_GLOBAL`, `CUSTOM`).
2. **Deterministic Pre-Execution Evaluation:** Evaluates operations (quarantine release, high-value transfer, commissioning, receiving, dispatch) before execution against active policies.
3. **Automated Technical Readiness Assessments:** Evaluates technical capabilities against US DSCSA and FDA 21 CFR Part 11 requirements.
4. **Strict Scope Invariant & Regulatory Disclaimer:** The platform provides verifiable technical capabilities and immutable audit trails, but explicitly disclaims turn-key autonomous certification. Legal compliance requires organizational Standard Operating Procedures (SOPs) and authorized deployment validation.

---

## 2. Dynamic Compliance Policy Profile

The entity [`CompliancePolicy.cs`](file:///backend/src/Aserona.Api/Features/Compliance/Governance/Models/CompliancePolicy.cs) defines fine-grained controls:

| Policy Attribute | US_FDA Profile | EU_EMA Profile | WHO_GLOBAL Profile | Description |
| :--- | :--- | :--- | :--- | :--- |
| `RequiresUnitLevelSerialization` | `true` | `true` | `false` | Mandates GS1 DataMatrix unit-level serial verification (SGTIN). |
| `RequiresDualApprovalForQuarantineRelease` | `true` | `true` | `true` | Mandates 2 distinct authorized signers for quarantine release. |
| `RequiresDualApprovalForHighValueTransfer` | `true` | `true` | `true` | Enforces dual authorization above threshold value. |
| `HighValueThreshold` | `$5,000` | `€10,000` | `$10,000` | Configurable monetary threshold triggering dual approval. |
| `AuditRetentionYears` | `6` | `10` | `7` | Retention period for immutable audit and transaction records. |
| `RequiresEpcisCapture` | `true` | `true` | `false` | Mandates EPCIS 2.0 event capture for supply-chain movements. |
| `RequiresEdiExchange` | `true` | `false` | `false` | Enforces ANSI X12 856 ASN exchange on shipments. |
| `RequiresHashChainedAudit` | `true` | `true` | `true` | Cryptographic SHA-256 hash chaining on all audit entries. |

---

## 3. Operational Compliance Evaluation Pipeline

Before performing sensitive transactions, systems or mobile clients can invoke:

`POST /api/compliance/evaluate`

```json
{
  "operationType": "QUARANTINE_RELEASE",
  "serializedItemCount": 100,
  "estimatedTotalValue": 12500.00,
  "jurisdictionCode": "US_FDA",
  "tenantId": "d8e3c11f-50b3-4f94-9669-07fa6d34e2c0",
  "hasPhysicalScanVerification": true,
  "hasDualApproval": false,
  "hasEpcisEvent": true,
  "hasEdiAsn": true
}
```

**Evaluation Response:**
```json
{
  "isAllowed": false,
  "jurisdictionCode": "US_FDA",
  "policyProfile": "Built-in US DSCSA Profile",
  "requiredControls": [
    "Unit-Level Serialization (SGTIN-96 / DataMatrix)",
    "Dual-Signer Electronic Authorization",
    "EPCIS 2.0 Supply-Chain Event Capture",
    "Cryptographic SHA-256 Hash Chained Audit Trail"
  ],
  "violations": [
    "Quarantine disposition/release strictly requires dual authorized sign-offs."
  ],
  "disclaimer": "Aserona provides technical capabilities and verifiable records for healthcare supply chain interoperability and regulatory readiness. This assessment evaluates technical software capability and does not constitute a legal declaration of regulatory compliance or formal agency certification."
}
```

---

## 4. Technical Readiness Assessments

### 4.1 US DSCSA Readiness Assessment (`GET /api/compliance/assessments/dscsa`)

Assesses technical readiness against DSCSA Title II / 21 U.S.C. § 360eee:

1. **Standardized Numerical Identifier (SNI) (§ 582(b)(2)):** GS1-128 / DataMatrix encoding GTIN-14, Serial (up to 20 alphanumeric chars), Expiration Date (YYMMDD), and Lot Number.
2. **Verification of Suspect & Illegitimate Product (§ 582(b)(4)):** Real-time API verification of SGTIN, batch, and expiry with deterministic quarantine routing.
3. **Interoperable Electronic Tracing (§ 582(g)(1)):** EPCIS 2.0 JSON-LD exchange capturing Transaction Information (TI) and Transaction Statement (TS).
4. **Advance Ship Notice (EDI 856):** Inbound and outbound packaging hierarchy linkage (SSCC tare, GTIN case, serial pack).
5. **6-Year Record Retention (§ 582(e)(4)):** Immutable, cryptographically chained audit trails verified via Merkle trees.

### 4.2 FDA 21 CFR Part 11 Assessment (`GET /api/compliance/assessments/part11`)

Assesses electronic records and electronic signatures readiness:

1. **System Validation (§ 11.10(a)):** 314+ automated unit and integration tests verifying deterministic behavior.
2. **Protection and Generation of Records (§ 11.10(b) & (c)):** Append-only audit records and EPCIS ledger.
3. **Computer-Generated Audit Trails (§ 11.10(e)):** SHA-256 hash chaining $H(n) = \text{SHA-256}(H(n-1) \parallel \text{Canonical}(n))$ with sequence numbers and operator identity.
4. **Dual Electronic Signatures (§ 11.50, § 11.70, § 11.100):** Dual authorized signatures with separation of duties, operator identity, timestamp, and explicit reason code.
5. **Authority Checks (§ 11.10(g)):** Multi-tenant isolation and role-based permissions preventing unauthorized overrides.

---

## 5. Non-Negotiable Invariants

1. **Non-Clinical Boundary:** Compliance governance strictly governs supply-chain items, batches, and logistics unit events. It does not evaluate clinical diagnosis, patient indications, or prescribing rules.
2. **Backend Authority:** Operational decisions (quarantine disposition, transfer execution, inventory increments) are authoritatively executed only when compliant with active policies.
3. **No Synthetic Regulatory Certification:** Reports and API responses explicitly include the regulatory disclaimer, preventing deceptive claims of automatic agency certification.

