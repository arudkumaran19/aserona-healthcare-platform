# Aserona Platform  -  Bluetooth Low Energy (BLE) Cold-Chain Telemetry Guide
## Sensor Protocols, WHO Thermal Corridors & Automated Quarantine Escalation

**Phase:** 08  
**Classification:** Enterprise Cold-Chain Logistics  
**Compliance Standard:** WHO Technical Report Series No. 961 (Good Storage and Distribution Practices)  

---

## 1. Protocol Architecture & GATT Specifications

The cold-chain subsystem (`mobile/lib/core/cold_chain/`) interfaces with BLE wireless temperature loggers (Sensitech, InTemp, generic GATT loggers) placed within active thermal packaging, vaccine shippers, and refrigerated transport vans.

```mermaid
flowchart LR
    Sensor["BLE Sensor / Datalogger\n(InTemp / Sensitech)"]
    GATT["Standard GATT Service\n0x1809 / 0x181A"]
    Parser["TemperatureTelemetryParser\n(mobile/lib/core/cold_chain/parsers)"]
    Svc["ColdChainTelemetryService\n(State & Excursion Engine)"]
    Gauge["ColdChainGaugeWidget\n(Live UI & Operator Alerts)"]
    Backend["Authoritative Backend API\n(PUT /api/v1/coldchain/quarantine)"]

    Sensor -->|BLE Advertisements / Indications| GATT
    GATT --> Parser
    Parser --> Svc
    Svc --> Gauge
    Svc -.->|Thermal Excursion Threshold Breached| Backend
```

### GATT Characteristics Parsed

1. **Environmental Sensing  -  Temperature (`0x2A6E`):**
   - **Byte Length:** 2 bytes.
   - **Encoding:** 16-bit signed integer (little-endian), representing temperature in hundredths of a degree Celsius ($0.01^\circ\text{C}$).
   - **Formula:** $\text{Temperature}(^\circ\text{C}) = \frac{\text{int16\_val}}{100.0}$
   - **Example:** Hex `[0x34, 0x01]` $\rightarrow 0x0134 = 308 \rightarrow 3.08^\circ\text{C}$.

2. **Health Thermometer  -  Temperature Measurement (`0x2A1C`):**
   - **Byte Length:** 5 bytes (1 byte flags + 4 bytes IEEE 11073 32-bit FLOAT).
   - **Flags Byte:** Bit 0 = 0 (Celsius), Bit 0 = 1 (Fahrenheit).
   - **IEEE 11073 Format:** 8-bit signed exponent + 24-bit signed mantissa.

---

## 2. Thermal Corridors & Threshold Evaluation

Aserona supports multi-tiered temperature corridors configured per pharmaceutical formulation:

| Corridor Type | Min Temp ($^\circ\text{C}$) | Max Temp ($^\circ\text{C}$) | Typical Medication Classes | Action on Breach |
|---|---|---|---|---|
| **Refrigerated (Default)** | $+2.0^\circ\text{C}$ | $+8.0^\circ\text{C}$ | Vaccines, Insulins, Biologics, Monoclonal Antibodies | Immediate acoustic/haptic warning; auto-quarantine prompt |
| **Controlled Room Temp (CRT)** | $+15.0^\circ\text{C}$ | $+25.0^\circ\text{C}$ | Injectables, Antibiotics, Standard Parenterals | Warning logged to audit trail |
| **Frozen** | $-25.0^\circ\text{C}$ | $-15.0^\circ\text{C}$ | Plasma, Select Viral Vaccines | Excursion counter incremented |
| **Ultra-Cold (Dry Ice)** | $-80.0^\circ\text{C}$ | $-60.0^\circ\text{C}$ | mRNA Vaccine Stock, Cryopreserved Cell Products | Emergency logistics notification |

---

## 3. Automated Excursion Protocol & Authoritative Quarantine

When a BLE sensor reports temperatures outside the safe corridor:

1. **Local Evaluation:**
   - The parser determines `ColdChainStatus.excursionHigh` or `ColdChainStatus.excursionLow`.
   - `ColdChainTelemetryService` emits a `ThermalExcursionAlert`.
2. **Operator Interface:**
   - The `ColdChainGaugeWidget` changes status badge to vibrant red (`AppColors.error`).
   - A modal dialog prompts the Field Officer or Warehouse Receiver:
     *"Thermal excursion detected ($9.5^\circ\text{C}$). Exceeds safe corridor ($2^\circ\text{C} - 8^\circ\text{C}$). Confirm batch quarantine?"*
3. **Authoritative Backend Action:**
   - On confirmation, the client dispatches:
     `PUT /api/v1/coldchain/quarantine`
     Payload:
     ```json
     {
       "medicineBatchId": "...",
       "reason": "BLE thermal excursion detected: 9.5°C at 2026-10-30T19:30:00Z",
       "temperatureCelsius": 9.5,
       "sensorId": "BLE-TEMPTALE-0192"
     }
     ```
   - If offline, this mutation is enqueued in the `SyncCoordinator` with an `X-Idempotency-Key` and executed immediately when connectivity resumes.
   - Central backend sets batch status to `Quarantined`, blocks picking/redistribution, and logs an immutable audit event.

