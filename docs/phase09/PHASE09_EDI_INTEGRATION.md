# Aserona Platform  -  Phase 09 Enterprise EDI Integration Gateway Specification
## ANSI X12 Transactions (850, 856, 810), 997 Functional Acknowledgements & Procurement Integration

**Phase:** 09  
**Classification:** Enterprise B2B Integration Specification  
**Standard Compliance:** ANSI ASC X12 Standards Release 004010, GS1 US Healthcare EDI Implementation Guidelines  

---

## 1. Architectural Overview & Workflow Flowchart

The EDI Gateway allows Aserona to interface with external pharmaceutical distributors, suppliers, and enterprise hospital procurement networks using standard ASC X12 messages:

```mermaid
sequenceDiagram
    autonumber
    participant Supplier as External Supplier EDI System
    participant Gateway as Aserona EDI Gateway (POST /api/edi/inbound)
    participant Ledger as EdiTransaction Ledger
    participant Store as Aserona Warehouse & Receiving

    Note over Supplier,Gateway: Inbound Advance Ship Notice (ASN)
    Supplier->>Gateway: Sends ANSI X12 856 Payload
    Gateway->>Gateway: Parse ISA, GS, ST Envelopes & Check Duplicates (ICN/ST)
    Gateway->>Gateway: Parse Packaging Hierarchy (Shipment -> Tare -> Item -> Serials)
    Gateway->>Ledger: Persist EdiTransaction (Status: Processed)
    Gateway->>Gateway: Generate ANSI X12 997 Functional Acknowledgement (AK9*A)
    Gateway-->>Supplier: Returns X12 997 (Accepted)

    Note over Gateway,Store: Invariant: Physical Receiving Invariant
    Note over Gateway,Store: Accepted ASN creates expected shipment record;<br/>Physical receipt is NOT confirmed until physical bay scan!

    Store->>Store: Mobile Optical Scan (GS1 DataMatrix: GTIN + Batch + Serial)
    Store->>Store: Confirm Physical Goods Receipt (POST /api/procurement/receiving/confirm)

    Note over Gateway,Supplier: Outbound Purchase Order (PO)
    Store->>Gateway: Generate PO (POST /api/edi/outbound/850/{poId})
    Gateway->>Gateway: Format X12 850 (BEG, N1*BY, N1*SE, PO1 lines)
    Gateway-->>Supplier: Dispatches ANSI X12 850 Payload
```

---

## 2. Supported X12 Transaction Sets

| Transaction Set | Transaction Name | Direction | Core Segments Parsed / Generated | Business Purpose |
|---|---|:---:|---|---|
| **X12 850** | Purchase Order | Outbound / Inbound | `ISA`, `GS`, `ST`, `BEG`, `N1*BY`, `N1*SE`, `PO1`, `CTT`, `SE`, `GE`, `IEA` | Orders medications with authorized unit prices, quantities, and GLN routing. |
| **X12 856** | Advance Ship Notice (Ship Notice / Manifest) | Inbound | `BSN`, `HL*S` (Shipment), `HL*T` (Tare/Pallet with `MAN*GM` SSCC-18), `HL*I` (Item with `LIN*UK` GTIN, `REF*LT` Lot, `DTM*036` Expiry, `REF*SE` Serials) | Pre-advises shipment contents and logistics unit aggregations prior to dock arrival. |
| **X12 810** | Invoice | Inbound | `BIG`, `N1*SE`, `IT1`, `TDS` | Provides billing itemization for automated 3-way matching (PO vs. Receipt vs. Invoice). |
| **X12 997** | Functional Acknowledgement | Outbound | `AK1`, `AK2`, `AK5`, `AK9` | Cryptographic/syntactic delivery receipt confirming acceptance (`AK9*A`) or syntax rejection (`AK9*R`). |

---

## 3. Reliability & Idempotency Rules

1. **Interchange Deduplication:**
   Every incoming transmission is tracked by composite key `(InterchangeControlNumber, TransactionSetControlNumber)`. If a duplicate is received, the gateway logs a `DUPLICATE_REJECTED` status and returns an X12 997 rejection with error code `3` ("Duplicate Transaction Set").
2. **Deterministic Receiving Separation:**
   An accepted X12 856 ASN updates the shipment pre-advice. It strictly **does not** increment inventory balances or mark goods as physically received. Only physical warehouse scanning verifies authentic receipt.

