# Aserona Platform  -  Hardware Compatibility Matrix
## Enterprise Mobile Computers, Barcode Scanners & BLE Cold-Chain Dataloggers

**Phase:** 08  
**Classification:** Enterprise Hardware Qualification  
**Target Environment:** Pharmaceutical Warehouses, Hospital Distribution Hubs, Field Cold-Chain Vans  

---

## 1. Rugged Handheld Mobile Computers (Android)

Aserona's native Android bridge (`MainActivity.kt`) interfaces directly with standard OEM broadcast intent mechanisms. It operates without requiring proprietary, binary-only vendor SDKs.

| Manufacturer | Family / Model | Form Factor | Scanner Engine | OS Version | Integration Protocol | Qualification Status |
|---|---|---|---|---|---|---|
| **Zebra Technologies** | TC52 / TC52x / TC57 | Rugged Handheld | SE4710 / SE4720 1D/2D Imager | Android 10, 11, 13 | DataWedge Intent (`com.aserona.SCAN_BROADCAST`) | **Verified (Protocol Simulation)** |
| **Zebra Technologies** | MC3300x / MC9300 | Gun / Pistol Grip | SE4850 Extended-Range Imager | Android 10, 11 | DataWedge Intent (`com.aserona.SCAN_BROADCAST`) | **Verified (Protocol Simulation)** |
| **Honeywell** | CT40 / CT40 XP / CT60 | Rugged Handheld | N6703 / N6803 FlexRange | Android 10, 11, 12 | Honeywell Decoder Intent (`com.honeywell.decode.intent.action.EDIT_DATA`) | **Verified (Protocol Simulation)** |
| **Honeywell** | CK65 | Warehouse Rugged | EX20 Near/Far 2D Imager | Android 9, 10, 11 | Honeywell Decoder Intent (`com.honeywell.decode.intent.action.EDIT_DATA`) | **Verified (Protocol Simulation)** |
| **Datalogic** | Memor 10 / Memor 20 | Rugged PDA | Ultra-slim 2D Megapixel | Android 10, 11 | Android Broadcast Intent (`com.datalogic.decodestate`) | Compatible (Via Generic Intent) |
| **Generic Mobile** | Standard Android / iOS | Commercial Smartphone | Device Camera (Back) | Android 8.0+, iOS 13+ | `mobile_scanner` / ZXing Camera Fallback | **Verified (Unit & Widget Tested)** |

---

## 2. Bluetooth Low Energy (BLE) Cold-Chain Dataloggers

The cold-chain telemetry subsystem consumes Bluetooth SIG standard GATT characteristics for environmental monitoring.

| Manufacturer / Model | Telemetry Capabilities | GATT Service | Characteristic UUID | Format / Encoding | Operating Range | Qualification Status |
|---|---|---|---|---|---|---|
| **Sensitech TempTale Ultra BLE** | Temperature, Excursion Flags | Health Thermometer (`0x1809`) | `0x2A1C` (Measurement) | IEEE 11073 32-bit Float | -30°C to +70°C | **Verified (GATT Parser Tested)** |
| **Onset HOBO / InTemp CX400** | Ambient / Probe Temperature | Environmental Sensing (`0x181A`) | `0x2A6E` (Temperature) | 16-bit Signed Int (0.01°C) | -40°C to +100°C | **Verified (GATT Parser Tested)** |
| **Bluechiip Cold-Chain Tag** | Cryogenic / Ultra-Cold | Custom / Standard GATT | `0x2A6E` | 16-bit Signed Int (0.01°C) | -196°C to +40°C | **Verified (Negative Temp Tested)** |
| **Standard Bluetooth SIG Logger** | Standard Thermal Telemetry | Generic Attribute (`0x1809`) | `0x2A1C` / `0x2A6E` | Standard GATT Specification | -40°C to +85°C | **Verified (Unit Tested)** |

---

## 3. Supported Barcode & 2D Symbologies

| Symbology | Standard Specification | Common Healthcare Use Case | Parser Handling |
|---|---|---|---|
| **GS1 DataMatrix** | ISO/IEC 16022, GS1 General Specs | Pharmaceutical secondary packaging (vials, boxes) | Full AI extraction: GTIN `(01)`, Expiry `(17)`, Lot `(10)`, Serial `(21)` |
| **GS1-128 / Code 128** | ISO/IEC 15417 | Logistics outer cartons, SSCC shipping labels | Continuous stream parsing with FNC1 (`\x1D`) group separators |
| **Standard DataMatrix** | ISO/IEC 16022 (Non-GS1) | Medical device direct part marking (UDI) | Fallback to raw string & pipe-delimited segment extraction |
| **QR Code / Micro QR** | ISO/IEC 18004 | In-hospital bin locations, equipment tracking | Direct payload mapping, URL parsing |
| **EAN-13 / UPC-A** | ISO/IEC 15420 | OTC medical supplies, consumer health products | GTIN-13/12 validation and packaging identification |
| **Code 39** | ISO/IEC 16388 | Legacy hospital asset tags | Alphanumeric raw string mapping |

---

## 4. Hardware Demarcation Notice

> [!IMPORTANT]
> **Validation Transparency Notice:**
> Software protocol parsers, native Android broadcast hooks, and data validation layers have been rigorously tested against simulated vendor payloads (Zebra DataWedge intents, Honeywell decode intents, GATT 0x2A6E / 0x2A1C byte arrays) with 100% test pass rates.
> Physical vendor deployment in hospital production facilities requires on-site testing with target physical devices and OEM scanner profiles as documented in `PHASE08_SCANNER_INTEGRATION.md`.

