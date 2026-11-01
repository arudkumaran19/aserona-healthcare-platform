# Aserona Platform  -  Phase 08 Architecture Specification
## Industrial Edge, Hardware Scanner Abstraction, BLE Cold-Chain & Offline Synchronization

**Phase:** 08  
**Classification:** Enterprise Mobile & Edge Architecture  
**Component:** Flutter Mobile (`mobile/`), ASP.NET Core Authoritative API (`backend/`)  
**Status:** Implemented & Verified  

---

## 1. Architectural Scope & Edge Operational Boundaries

Phase 08 hardens the Aserona Flutter client into an industrial-grade enterprise warehouse and field logistics application. It operates in environments with intermittent connectivity, extreme cold-chain sensitivity, and hardware scanning peripherals.

```mermaid
flowchart TD
    subgraph IndustrialHardware["Industrial Hardware & Peripherals"]
        Zebra["Zebra TC52 / TC57 / MC3300\n(DataWedge Intent)"]
        Honeywell["Honeywell CT40 / CT60\n(Broadcast Intent)"]
        Camera["Device Camera\n(ZXing / Mobile Scanner)"]
        BLE["BLE Cold-Chain Sensors\n(GATT 0x1809 / 0x2A6E / 0x2A1C)"]
    end

    subgraph NativeAndroid["Android Native Host (MainActivity.kt)"]
        BR_Zebra["BroadcastReceiver\ncom.aserona.SCAN_BROADCAST"]
        BR_Honeywell["BroadcastReceiver\ncom.honeywell.decode.intent.action.EDIT_DATA"]
        EC_Scanner["EventChannel\ncom.aserona.mobile/scanner_events"]
        MC_Scanner["MethodChannel\ncom.aserona.mobile/scanner_commands"]
    end

    subgraph FlutterEdge["Flutter Industrial Core (lib/core/)"]
        subgraph ScannerSubsystem["Scanner Subsystem"]
            Adapters["Scanner Adapters\n(Zebra / Honeywell / Camera)"]
            Service["ScannerService\n(600ms Debounce & Haptics)"]
            GS1Parser["GS1 DataMatrix Parser\n(AI 01, 17, 10, 21, 310x)"]
        end

        subgraph ColdChainSubsystem["Cold-Chain Telemetry Subsystem"]
            TelemetryParser["TemperatureTelemetryParser\n(GATT 16-bit / IEEE 11073 32-bit)"]
            ColdChainService["ColdChainTelemetryService\n(2°C - 8°C Corridor Check)"]
            GaugeWidget["ColdChainGaugeWidget\n(Real-Time Excursion Alert)"]
        end

        subgraph OfflineSubsystem["Offline-First Sync Engine"]
            QueueStorage["OfflineQueueStorage\n(Durable Local SharedPreferences)"]
            SyncCoord["SyncCoordinator\n(FIFO Queue, X-Idempotency-Key)"]
            StatusBar["OfflineSyncStatusBar\n(Pending Operations Indicator)"]
        end

        subgraph SecuritySubsystem["Enterprise Security Subsystem"]
            Biometrics["BiometricAuthService\n(BiometricPrompt / LocalAuth)"]
            Integrity["DeviceIntegrityService\n(su Binaries, Root, Debug Checks)"]
        end
    end

    subgraph BackendGateway["Authoritative Backend (ASP.NET Core)"]
        IdempotencyMW["IdempotencyMiddleware\n(24h Sliding Cache, Replay Detection)"]
        AuthControllers["Authoritative Controllers\n(Inventory, Receiving, Quarantine, Telemetry)"]
        Postgres[(PostgreSQL Database)]
    end

    %% Connections
    Zebra --> BR_Zebra
    Honeywell --> BR_Honeywell
    BR_Zebra --> EC_Scanner
    BR_Honeywell --> EC_Scanner
    EC_Scanner --> Adapters
    Camera --> Adapters
    Adapters --> Service
    Service --> GS1Parser
    
    BLE --> TelemetryParser
    TelemetryParser --> ColdChainService
    ColdChainService --> GaugeWidget

    Service -.->|Scanned Operations| OfflineSubsystem
    ColdChainService -.->|Telemetry Excursion| OfflineSubsystem

    SyncCoord -->|HTTPS + X-Idempotency-Key| IdempotencyMW
    IdempotencyMW --> AuthControllers
    AuthControllers --> Postgres
```

---

## 2. Invariant Security and Authoritative State Principles

1. **Non-Clinical Boundary:**
   The edge platform exclusively captures logistic tracking (GS1 DataMatrix, batches, serials, expiry dates, package counts) and environmental telemetry (storage temperatures, coordinates). It never prescribes, diagnoses, calculates dosages, or intervenes in clinical decisions.
2. **Authoritative Backend Dominance:**
   Mobile edge devices and AI background agents **cannot** mutate central inventory balances, release quarantined batches, or bypass role permissions. Every offline mutation is an *intended request* queued for deterministic backend evaluation.
3. **Deterministic Idempotency:**
   Every queued operation generates an immutable UUID (`X-Idempotency-Key`). Replays or retries against `POST /api/v1/inventory/receiving`, `PUT /api/v1/coldchain/quarantine`, or `POST /api/v1/transfers` return the cached authoritative response without duplicating business transactions.
4. **Conflict Rejection (No Last-Write-Wins):**
   If an offline inventory adjustment references an expired batch, a closed transfer, or a state that has been altered upstream, the backend returns `HTTP 409 Conflict`. The mobile sync engine captures the conflict without silently overwriting backend state.

---

## 3. Subsystem Breakdown

### 3.1 Hardware Scanner Subsystem (`lib/core/scanner/`)
- **`IScannerAdapter` Contract:** Provides unified stream `Stream<ScannedCode>` and configuration hooks (`startListening()`, `stopListening()`).
- **`ZebraDataWedgeAdapter`:** Consumes raw broadcast events (`data_string`, `symbology`) sent via Android intent from Zebra Enterprise Browser/DataWedge.
- **`HoneywellScannerAdapter`:** Consumes broadcast intents from Honeywell Mobility Edge decoders (`data`, `codeId`).
- **`Gs1DataMatrixParser`:** Parses ISO/IEC 16022 and GS1 General Specifications. Extracts:
  - **(01)** Global Trade Item Number (GTIN-14)
  - **(17)** Expiration Date (`YYMMDD`, handles `00` day convention)
  - **(10)** Batch / Lot Number (variable alphanumeric, up to 20 chars)
  - **(21)** Serial Number (variable alphanumeric, up to 20 chars)
  - Strips symbology identifier prefixes (`]d2`, `]C1`, `]e0`).

### 3.2 BLE Cold-Chain Subsystem (`lib/core/cold_chain/`)
- **GATT Characteristics:**
  - `0x2A6E` (Temperature): 16-bit signed integer in units of 0.01°C.
  - `0x2A1C` (Temperature Measurement): IEEE 11073 32-bit floating point format with flag octet.
- **Cold-Chain Corridor:**
  - Standard WHO/GDP corridor: `2.0°C` to `8.0°C`.
  - Configurable sub-ranges (e.g. Ultra-Cold `-80.0°C` to `-60.0°C`).
  - Automatic `ThermalExcursionAlert` dispatch when reading crosses threshold.
  - Backend quarantine integration: triggers `PUT /api/v1/coldchain/quarantine` when batch exposure limits are exceeded.

### 3.3 Offline Synchronization Engine (`lib/core/offline/`)
- **Persistent Storage:** Backed by durable JSON serialization in local device storage.
- **Queue Semantics:** Strict FIFO ordering to maintain operational causality.
- **Network Resilience:** Auto-reconnect triggered on network availability. Exponential backoff on transient errors (up to 5 retries).
- **Idempotency Propagation:** Injects `X-Idempotency-Key: <UUID>` header into every HTTP request.
- **Conflict Handling:** Traps HTTP 409 Conflict, flags the item as `SyncStatus.conflict`, and halts toxic queue progression until user review.

### 3.4 Enterprise Mobile Security (`lib/core/security/`)
- **Biometric Challenge:** Protects privileged warehouse operations (batch quarantine, dispatch release) via biometric prompt (Face / Fingerprint) or device PIN fallback.
- **Device Integrity Checks:** Probes for unauthorized privilege escalation (`/system/bin/su`, `/system/xbin/su`, Magisk binaries, test-keys build signatures).
- **Surface Protection:** Android `FLAG_SECURE` integration to prevent memory leaks and screenshot capture of sensitive shipment manifests.

