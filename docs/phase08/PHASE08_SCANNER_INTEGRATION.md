# Aserona Platform  -  Hardware Scanner Integration Guide
## Zebra DataWedge, Honeywell Mobility Edge & GS1 DataMatrix Processing

**Phase:** 08  
**Classification:** Enterprise Edge Guide  
**Target Audience:** Warehouse IT Administrators, Field Mobility Engineers, Flutter Developers  

---

## 1. Zebra DataWedge Configuration

To enable hardware laser/imager scanning on Zebra handhelds (TC52, TC57, MC3300), configure an enterprise DataWedge profile.

### Step-by-Step Profile Setup
1. Launch **DataWedge** on the Zebra device.
2. Create a new profile named: `Aserona Warehouse`.
3. In **Associated Apps**, tap **Menu > New app/activity**:
   - Select Package: `com.aserona.mobile`
   - Select Activity: `com.aserona.mobile.MainActivity` (or `*`)
4. In **Barcode Input**:
   - Check **Enabled**.
   - Under **Decoders**, enable:
     - `Data Matrix`
     - `GS1 DataMatrix`
     - `GS1-128`
     - `QR Code`
     - `Code 128`
     - `EAN-13`
5. In **Keystroke Output**:
   - Uncheck **Enabled** (disables slow virtual keyboard wedge injection).
6. In **Intent Output**:
   - Check **Enabled**.
   - **Intent action:** `com.aserona.SCAN_BROADCAST`
   - **Intent category:** (Leave empty / default)
   - **Intent delivery:** `Broadcast Intent`
7. Save and exit. When Aserona is launched or brought to the foreground, physical trigger presses will instantly dispatch decoded barcodes to `MainActivity.kt`.

---

## 2. Honeywell Mobility Edge Configuration

For Honeywell devices (CT40, CT60, CK65):
1. Open **Settings > Honeywell Settings > Scanning > Internal Scanner > Default Profile**.
2. Tap **Data Processing Settings**:
   - Set **Wedge Method** to `Standard`.
   - Set **Data Intent** to `Enabled`.
   - **Action:** `com.honeywell.decode.intent.action.EDIT_DATA`
   - Set **Symbology Prefix** to `None` or `AIM ID`.
3. Tap **Symbology Settings**:
   - Ensure `Data Matrix`, `GS1 DataMatrix`, and `GS1-128` are enabled.

---

## 3. Flutter Event Channel Architecture

Aserona uses an asynchronous native stream bridge to deliver barcode scans without UI thread contention.

```mermaid
sequenceDiagram
    autonumber
    actor Operator as Warehouse Operator
    participant HW as Laser Imager / Hardware Engine
    participant Android as Android OS (MainActivity.kt)
    participant Channel as Flutter EventChannel ("com.aserona.mobile/scanner_events")
    participant Svc as ScannerService (Riverpod)
    participant Parser as Gs1DataMatrixParser
    participant UI as ASN Receiving / Batch Screen

    Operator->>HW: Pulls Hardware Scan Trigger
    HW->>Android: Broadcast Intent ("com.aserona.SCAN_BROADCAST")
    Android->>Channel: events.success(scanMap)
    Channel->>Svc: onData(scanMap)
    Svc->>Svc: Deduplicate (suppress if < 600ms duplicate)
    Svc->>Svc: Trigger Haptic Feedback (HapticFeedback.mediumImpact)
    Svc->>Parser: parse(rawPayload)
    Parser-->>Svc: Gs1BarcodeResult (GTIN, Batch, Expiry, Serial)
    Svc->>UI: StreamSubscription.onData(ScannedCode)
    UI->>UI: Update Verified Count / Auto-match Batch Line
```

---

## 4. GS1 Application Identifier (AI) Rules & Parsing

The `Gs1DataMatrixParser` (`mobile/lib/core/scanner/parsers/gs1_datamatrix_parser.dart`) supports standard healthcare GS1 syntax:

| AI | Meaning | Length | Example Value | Extracted Representation |
|---|---|---|---|---|
| `(01)` | GTIN-14 | Fixed 14 numeric digits | `07046261398572` | `gtin = "07046261398572"` |
| `(17)` | Expiry Date | Fixed 6 numeric digits (`YYMMDD`) | `270630` (or `270600` for month-end) | `expiryDate = DateTime(2027, 6, 30)` |
| `(10)` | Batch / Lot | Variable alphanumeric (up to 20) | `BATCH-AUG26` | `batchNumber = "BATCH-AUG26"` |
| `(21)` | Serial Number | Variable alphanumeric (up to 20) | `SN-882910` | `serialNumber = "SN-882910"` |
| `(310x)` | Net Weight (kg) | Fixed 6 digits with decimal position | `3102000500` | `netWeightKg = 5.0` |

### Special Edge Cases Handled:
1. **Continuous Stream with FNC1:** When scanners pass raw data containing ASCII group separator `\x1D` instead of human-readable brackets, the parser extracts variable-length fields (AI 10 and AI 21) delimited by `\x1D`.
2. **End-of-Month Convention (`DD = 00`):** In GS1, expiry dates with day `00` (e.g. `270600`) represent the final calendar day of that month. The parser computes `DateTime(year, month + 1, 0)` so `270600` correctly resolves to `2027-06-30`.
3. **Symbology Prefix Stripping:** Scanners prepending ISO/IEC AIM identifiers (such as `]d2` for Data Matrix or `]C1` for GS1-128) have these automatically stripped before parsing.
4. **Pipe-Delimited Fallback:** Non-standard warehouse formats (`GTIN|BATCH|EXPIRY|SERIAL`) are parsed gracefully without crashing.

