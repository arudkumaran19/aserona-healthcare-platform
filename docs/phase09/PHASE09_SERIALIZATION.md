# Aserona Platform  -  Phase 09 Pharmaceutical Serialization Specification
## Serial Lifecycle States, Packaging Aggregation & Suspect Product Verification

**Phase:** 09  
**Classification:** Enterprise Serialization Architecture  
**Regulatory Context:** US DSCSA (Drug Supply Chain Security Act), EU FMD (Falsified Medicines Directive)  

---

## 1. Serialization Architecture & State Machine

Serialized pharmaceutical packages transition through discrete lifecycle states enforced by the backend authority:

```mermaid
stateDiagram-v2
    [*] --> Created: Serial Allocated
    Created --> Commissioned: Packaging & Physical Labeling
    Commissioned --> Packed: Placed into Carton / Shipper
    Packed --> Aggregated: Aggregated into SSCC Logistics Unit
    Aggregated --> Shipped: Dispatched with ASN (X12 856 / EPCIS)
    Shipped --> Received: Physical Receiving Bay Verification
    Received --> Disaggregated: Pallet Broken Down at Facility
    Disaggregated --> Decommissioned: Dispensed or Administered
    
    Commissioned --> Quarantined: Temperature Excursion / Defect
    Packed --> Quarantined: Damaged Container
    Received --> Quarantined: Discrepancy on Receipt
    
    Commissioned --> Recalled: Manufacturer Safety Recall
    Aggregated --> Recalled: Manufacturer Safety Recall
    Received --> Recalled: Manufacturer Safety Recall
    Quarantined --> Recalled: Regulatory Recall Notice
    
    Quarantined --> Decommissioned: Authorized Destruction
    Recalled --> Decommissioned: Authorized Destruction
```

---

## 2. Invariant State Transition Rules

1. **Uniqueness Enforcement:**
   - Serial numbers must be unique within their GTIN scope: composite unique index on `(TradeItemId, SerialNumber)`.
   - Global SGTIN URN (`urn:epc:id:sgtin:<GTIN-14>.<SerialNumber>`) is globally unique across the database.
2. **Terminal States:**
   - `Decommissioned` is a terminal state. A decommissioned serial cannot be re-commissioned, re-aggregated, or received.
3. **Receipt Verification vs. ASN:**
   - An advance ship notice (ASN) or EPCIS dispatch event indicating items are `Shipped` does not automatically mark them as `Received`.
   - Physical receipt requires optical scanning of the GS1 DataMatrix at the hospital or warehouse receiving bay.
4. **Suspect Product & Counterfeit Prevention:**
   - The verification endpoint (`POST /api/traceability/verify`) validates the 4-part physical matrix against the manufacturer register:
     - GTIN-14 match.
     - Batch/Lot existence and active status.
     - Batch expiration date match.
     - Serial number commissioning verification.
   - If an uncommissioned serial is scanned on an authentic GTIN, the system flags the scan as `UNCOMMISSIONED_SERIAL` and returns a suspect counterfeit alert.

---

## 3. Aggregation & Logistics Units (SSCC-18)

Logistics units represent multi-pack physical containers:
- **`LogisticsUnit` Entity:** Identified by standard 18-digit SSCC.
- **Hierarchical Nesting:** Child logistics units can be nested inside parent logistics units (e.g. 50 Cartons inside 1 Master Pallet) via `ParentLogisticsUnitId`.
- **Disaggregation:** When a pallet is unpacked at a hospital receiving depot, calling `POST /api/traceability/logistics-units/disaggregate` unlinks all child items, transitions their state to `Disaggregated`, and records the disaggregation timestamp.

