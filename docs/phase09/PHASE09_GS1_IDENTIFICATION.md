# Aserona Platform  -  Phase 09 GS1 Identification Specification
## GTIN, GLN, SSCC, SGTIN & Check-Digit Algorithms for Healthcare Logistics

**Phase:** 09  
**Classification:** Enterprise Standards Specification  
**Standard Compliance:** GS1 General Specifications Release 23.0, GS1 Healthcare Implementation Guidelines  

---

## 1. Architectural Scope & Identification Key Hierarchy

In pharmaceutical supply chains, unambiguous global identification across all packaging levels and physical physical locations is mandatory. Aserona implements standard GS1 identification keys:

```mermaid
flowchart TD
    subgraph LegalAndLocations["Parties & Locations (GLN-13)"]
        SupplierGLN["Supplier Legal Entity & Dock\n(GLN: 13 digits)"]
        HospitalGLN["Hospital Pharmacy & Receiving Bay\n(GLN: 13 digits)"]
    end

    subgraph ProductCatalog["Trade Item Definitions (GTIN-14)"]
        Medicine["Medicine Entity\n(Active Ingredient / Brand)"]
        TradeItemUnit["TradeItem (Unit)\n(GTIN-14: e.g. 00300933147012)"]
        TradeItemCase["TradeItem (Case / Shipper)\n(GTIN-14: e.g. 10300933147019)"]
    end

    subgraph BatchesAndSerials["Physical Instances & Serialization"]
        Batch["MedicineBatch\n(Lot Number: AI 10)"]
        SerialUnit["SerializedProduct (SGTIN)\nurn:epc:id:sgtin:00300933147012.SN-99120"]
    end

    subgraph LogisticsUnits["Transport Packaging (SSCC-18)"]
        Pallet["LogisticsUnit\n(SSCC: 18 digits - AI 00)"]
    end

    Medicine --> TradeItemUnit
    Medicine --> TradeItemCase
    TradeItemUnit --> Batch
    Batch --> SerialUnit
    SerialUnit -->|Aggregated into| Pallet
    SupplierGLN -.->|Dispatches to| HospitalGLN
```

---

## 2. GS1 Key Specifications & Check-Digit Algorithms

### 2.1 GS1 Modulo-10 Check Digit Calculation
All standard GS1 numeric identification keys (GTIN-8, GTIN-12, GTIN-13, GTIN-14, GLN-13, SSCC-18) share the identical Modulo-10 algorithm:
1. Moving from right to left (starting from the position immediately preceding the check digit), alternate multipliers between **3** and **1**.
2. Sum the weighted products:
   $$\text{Sum} = \sum_{i=1}^{N} d_i \times w_i \quad \text{where } w_i \in \{3, 1\}$$
3. Compute the remainder modulo 10:
   $$R = \text{Sum} \pmod{10}$$
4. The check digit is:
   $$\text{CheckDigit} = \begin{cases} 0 & \text{if } R = 0 \\ 10 - R & \text{if } R \ne 0 \end{cases}$$

Implementation verified in [`Gs1Validator.cs`](file:///c:/Users/arudk/Downloads/medistock/backend/src/Aserona.Api/Features/Traceability/Services/Gs1Validator.cs).

### 2.2 Global Trade Item Number (GTIN)
- **GTIN-14 Canonical Representation:** 14 numeric digits. Shorter GTINs (GTIN-8, GTIN-12, GTIN-13) are zero-padded on the left to 14 digits (`Gs1Validator.ToGtin14()`).
- **Indicator Digit (Position 1):** Indicates packaging level (0 for base unit, 1-8 for variable case packaging, 9 for variable measure).
- **GS1 Company Prefix & Item Reference (Positions 2-13):** Assigned by GS1 Member Organization and brand owner.
- **Check Digit (Position 14):** Modulo-10 check digit.

### 2.3 Global Location Number (GLN-13)
- **Length:** 13 numeric digits.
- **Application:** Mapped to `Facility.Gln` and `Supplier.Gln`. Identifies physical warehouse docks, dispensing pharmacies, and legal manufacturer entities.

### 2.4 Serial Shipping Container Code (SSCC-18)
- **Length:** 18 numeric digits.
- **Format:** `(ExtensionDigit)(GS1CompanyPrefix)(SerialReference)(CheckDigit)`.
- **Application:** Identifies unique logistics units (pallets, cartons, insulated shippers) during transit. Mapped to `LogisticsUnit.Sscc`.

### 2.5 Serialized GTIN (SGTIN)
- **URN Syntax:** `urn:epc:id:sgtin:<GTIN-14>.<SerialNumber>`
- **Character Set:** Alphanumeric, up to 20 characters for serial numbers.
- **Application:** Mapped to `SerializedProduct.SgtinUrn`.

