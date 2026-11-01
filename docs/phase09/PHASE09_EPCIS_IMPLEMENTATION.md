# Aserona Platform  -  Phase 09 GS1 EPCIS 2.0 Event Architecture Specification
## Capture & Query Interfaces, Core Business Vocabulary (CBV 2.0) & Cold-Chain Sensor Integration

**Phase:** 09  
**Classification:** Enterprise Interoperability Specification  
**Standard Compliance:** GS1 Electronic Product Code Information Services (EPCIS) Standard Release 2.0, GS1 CBV 2.0  

---

## 1. Architectural Scope & Event Types

EPCIS 2.0 establishes a standard data exchange layer enabling trading partners to capture, store, query, and verify supply-chain event visibility. EPCIS events represent historical observations ("what, when, where, and why").

```mermaid
flowchart TD
    subgraph CaptureInterfaces["Capture Endpoints (POST /api/epcis/v2/capture)"]
        SupplierApp["Supplier Despatch System"]
        AseronaInternal["Aserona Warehouse / ASN Receiving Bay"]
        FieldVans["Cold-Chain Field Vans (BLE Telemetry)"]
    end

    subgraph EpcisProcessingEngine["EPCIS 2.0 Engine (backend/src/Aserona.Api/Features/Traceability/Epcis/)"]
        DocValidator["Schema 2.0 & CBV Validator"]
        DedupCheck["Duplicate EventID Verification (Idempotent)"]
        TenantFilter["Multi-Tenant Isolation Scoping"]
        EpcisLedger[("PostgreSQL epcis_events Table\n(Append-Only Event Store)")]
    end

    subgraph QueryInterfaces["Query Endpoints (GET /api/epcis/v2/events)"]
        HospitalClient["Hospital Traceability Portal"]
        AuditInspect["Regulatory & Audit Inspection"]
        PartnerAPI["External Trading Partner Integration"]
    end

    SupplierApp --> DocValidator
    AseronaInternal --> DocValidator
    FieldVans --> DocValidator
    DocValidator --> DedupCheck
    DedupCheck --> TenantFilter
    TenantFilter --> EpcisLedger
    EpcisLedger --> QueryInterfaces
```

### Supported Event Types
1. **`ObjectEvent`:** Captures lifecycle observations of physical serialized pharmaceutical products (SGTINs) or batches:
   - Commissioning, Receiving, Shipping, Inspecting, Decommissioning.
2. **`AggregationEvent`:** Captures the physical containment or aggregation of item-level SGTINs into logistics units (SSCC-18 pallets/cartons):
   - Action `ADD`: Packing into SSCC tote or pallet.
   - Action `DELETE`: Unpacking or disaggregation at hospital stores.
3. **`TransactionEvent`:** Associates serialized items with commercial business transactions (Purchase Orders, Invoices, ASNs).
4. **`TransformationEvent`:** Captures irreversible compound formulations or repackaging processes.

---

## 2. Core Business Vocabulary (CBV 2.0) Mappings

Aserona maps operational supply-chain actions to standardized CBV 2.0 URIs:

| Operational Activity | EPCIS Event Type | Business Step (`bizStep`) | Disposition (`disposition`) | Action |
|---|---|---|---|---|
| **Serial Commissioning** | `ObjectEvent` | `urn:epcglobal:cbv:bizstep:commissioning` | `urn:epcglobal:cbv:disp:active` | `ADD` |
| **Pallet Packing** | `AggregationEvent` | `urn:epcglobal:cbv:bizstep:packing` | `urn:epcglobal:cbv:disp:in_progress` | `ADD` |
| **Outbound Dispatch** | `ObjectEvent` | `urn:epcglobal:cbv:bizstep:shipping` | `urn:epcglobal:cbv:disp:in_transit` | `OBSERVE` |
| **Inbound ASN Receipt** | `ObjectEvent` | `urn:epcglobal:cbv:bizstep:receiving` | `urn:epcglobal:cbv:disp:active` | `OBSERVE` |
| **Cold-Chain Hold** | `ObjectEvent` | `urn:epcglobal:cbv:bizstep:inspecting` | `urn:epcglobal:cbv:disp:quarantined` | `OBSERVE` |
| **Pallet Unpacking** | `AggregationEvent` | `urn:epcglobal:cbv:bizstep:unpacking` | `urn:epcglobal:cbv:disp:active` | `DELETE` |
| **Dispensing / Administration** | `ObjectEvent` | `urn:epcglobal:cbv:bizstep:decommissioning` | `urn:epcglobal:cbv:disp:destroyed` | `DELETE` |

---

## 3. BLE Cold-Chain Sensor Elements (`sensorElementList`)

In accordance with Section 7.8 of the EPCIS 2.0 Standard, temperature telemetry captured from BLE loggers (Phase 08) is embedded into EPCIS events:

```json
{
  "sensorElementList": [
    {
      "sensorMetadata": {
        "time": "2026-10-31T20:15:00Z",
        "deviceID": "BLE-TEMPTALE-0821"
      },
      "sensorReport": [
        {
          "type": "gs1:Temperature",
          "value": 4.5,
          "uom": "CEL",
          "time": "2026-10-31T20:15:00Z"
        }
      ]
    }
  ]
}
```

---

## 4. RESTful API Contracts

### 4.1 Capture Endpoint: `POST /api/epcis/v2/capture`
- **Request Headers:** `Content-Type: application/json`, `Authorization: Bearer <token>`
- **Validation:** Enforces `schemaVersion == "2.0"`, verifies standard URIs, and ensures eventID uniqueness.
- **Idempotency:** Re-submitting an already processed `eventID` returns an error message indicating duplication without inserting duplicate records.

### 4.2 Query Endpoint: `GET /api/epcis/v2/events`
- **Parameters:** `eventType`, `epc`, `bizStep`, `disposition`, `readPoint`, `bizLocation`, `fromTimeUtc`, `toTimeUtc`, `pageSize`, `pageNumber`.
- **Tenant Scoping:** Automatically filters results to the caller's tenant boundary. Cross-tenant queries are blocked.

