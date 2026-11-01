# Aserona Platform  -  Phase 09 HL7 FHIR Healthcare Interoperability Specification
## SupplyRequest, SupplyDelivery, Location, Organization & AuditEvent REST API

**Phase:** 09  
**Classification:** Healthcare Informatics & Standards Specification  
**Standard Compliance:** HL7 FHIR Standard Release 4 (R4)  

---

## 1. Architectural Scope & Non-Clinical Invariant

Aserona interfaces with hospital Electronic Health Record (EHR) systems and health authority platforms using the HL7 FHIR Release 4 standard.

> [!IMPORTANT]
> **Strict Non-Clinical Boundary:**
> Aserona's FHIR endpoints exclusively exchange **operational and logistics resources** (`SupplyRequest`, `SupplyDelivery`, `Location`, `Organization`, `AuditEvent`).
> The platform does **not** exchange or implement clinical resources (`MedicationRequest`, `DiagnosticReport`, `CarePlan`, `Patient`, `Observation` for clinical vitals). It never makes diagnostic inferences, dosage calculations, or patient-specific medication decisions.

```mermaid
flowchart LR
    HospitalEHR["Hospital Enterprise System / EHR\n(SMART on FHIR Client)"]
    FHIR_API["Aserona FHIR R4 REST API\n(/api/fhir/r4/...)"]
    Mapper["FhirMappingService\n(Aserona.Api/Features/Interoperability/Fhir)"]
    DomainCore["Aserona Authoritative Domain\n(Facilities, Suppliers, Replenishment, Deliveries)"]

    HospitalEHR -->|GET / SupplyRequest| FHIR_API
    HospitalEHR -->|POST / SupplyRequest| FHIR_API
    HospitalEHR -->|GET / SupplyDelivery| FHIR_API
    HospitalEHR -->|GET / Location| FHIR_API
    HospitalEHR -->|GET / Organization| FHIR_API
    HospitalEHR -->|GET / AuditEvent| FHIR_API

    FHIR_API --> Mapper
    Mapper --> DomainCore
```

---

## 2. Resource Mapping Specifications

### 2.1 `SupplyRequest` $\leftrightarrow$ `ReplenishmentRequest`
- **FHIR Resource:** Represents an order for pharmaceutical supplies.
- **Status Mapping:** `active` (PendingPO), `completed` (PO_CREATED), `cancelled` (Rejected).
- **Coding:** Medication code mapped under `https://aserona.health/catalog/medicines`.
- **References:** `deliverTo` mapped to `Location/<FacilityId>`.

### 2.2 `SupplyDelivery` $\leftrightarrow$ `Delivery`
- **FHIR Resource:** Represents shipment transit and physical delivery confirmation.
- **Status Mapping:** `in-progress` (Pending / InTransit), `completed` (Delivered), `abandoned` (Failed).
- **Identifier:** Courier tracking number mapped under `https://aserona.health/identifiers/tracking-number`.
- **References:** `destination` mapped to `Location/<DestinationFacilityId>`, `supplier` mapped to `Organization/<SupplierId>`.

### 2.3 `Location` $\leftrightarrow$ `Facility`
- **FHIR Resource:** Represents physical hospitals, clinics, central warehouses, and dispensing docks.
- **Identifiers:** GS1 Global Location Number (GLN-13) mapped under `urn:oid:1.3.160` OID; internal facility code under `https://aserona.health/identifiers/facility-code`.
- **Position:** Exact WGS-84 geographical coordinates (`latitude`, `longitude`).

### 2.4 `Organization` $\leftrightarrow$ `Supplier`
- **FHIR Resource:** Represents legal supplier entities, manufacturers, and logistics partners.
- **Identifiers:** GS1 GLN-13 mapped under `urn:oid:1.3.160`.

### 2.5 `AuditEvent` $\leftrightarrow$ `SystemAuditLog`
- **FHIR Resource:** Represents compliance audit events.
- **Action Mapping:** `C` (Create/Receive), `U` (Update), `E` (Execute/Auth).
- **Outcome Mapping:** `0` (Success), `8` (Failure).

---

## 3. RESTful API Contracts (`/api/fhir/r4/`)

All endpoints return MIME type `application/fhir+json` or `application/json`:
- `GET /api/fhir/r4/SupplyRequest` $\rightarrow$ Returns `Bundle` of `SupplyRequest` resources.
- `GET /api/fhir/r4/SupplyRequest/{id}` $\rightarrow$ Returns individual `SupplyRequest`.
- `POST /api/fhir/r4/SupplyRequest` $\rightarrow$ Ingests inbound supply request, creates `ReplenishmentRequest`, returns HTTP 201 Created.
- `GET /api/fhir/r4/SupplyDelivery` $\rightarrow$ Returns `Bundle` of `SupplyDelivery` resources.
- `GET /api/fhir/r4/Location` $\rightarrow$ Returns `Bundle` of `Location` resources with GLNs.
- `GET /api/fhir/r4/Organization` $\rightarrow$ Returns `Bundle` of `Organization` resources with GLNs.
- `GET /api/fhir/r4/AuditEvent` $\rightarrow$ Returns `Bundle` of `AuditEvent` compliance logs.
- **Error Responses:** Rejections return valid FHIR `OperationOutcome` with severity, error code, and diagnostics.

