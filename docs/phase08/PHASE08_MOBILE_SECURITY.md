# Aserona Platform  -  Enterprise Mobile Security & Device Integrity Guide
## Biometric Authentication, Root/Jailbreak Detection, Memory Safety & MDM Readiness

**Phase:** 08  
**Classification:** Enterprise Security Specification  
**Compliance Context:** HIPAA Security Rule, EU GDPR Article 32, Zero-Trust Mobile Access  

---

## 1. Security Architecture Overview

Mobile healthcare logistics applications access highly sensitive inventory, consignment valuations, and pharmaceutical custody chains. Aserona implements defense-in-depth mobile hardening:

```mermaid
flowchart TD
    subgraph MobileDeviceSecurity["Edge Device Hardening Subsystem"]
        Bio["BiometricAuthService\n(Fingerprint / Face ID / Passcode Fallback)"]
        Integrity["DeviceIntegrityService\n(Root / Jailbreak / Debug Checks)"]
        NativeFlags["Native Window Flags\n(FLAG_SECURE Screen Obfuscation)"]
    end

    subgraph OperationGates["Gated Edge Workflows"]
        Gate1["Cold-Chain Batch Quarantine"]
        Gate2["Controlled Substance Dispatch"]
        Gate3["Offline Queue Synchronization"]
    end

    Integrity -->|Integrity Verified| Bio
    Bio -->|Challenge Passed| Gate1
    Bio -->|Challenge Passed| Gate2
    Bio -->|Challenge Passed| Gate3
```

---

## 2. Biometric Authentication Layer (`lib/core/security/`)

The `BiometricAuthService` wraps `local_auth` across Android `BiometricPrompt` and iOS `LAContext`:

- **Protected Workflows:**
  - Emergency Batch Quarantine confirmation.
  - Scheduled Narcotics / High-Value Pharmaceutical receiving.
  - Device un-quarantine and re-enrollment.
- **Biometric Factors Supported:**
  - Android Fingerprint / Biometric Class 3 (Strong).
  - Android Face Unlock (Class 3 certified).
  - iOS Touch ID and Face ID.
  - Strong Device Passcode / PIN fallback when biometrics are un-enrolled.
- **Security Invariant:**
  Biometric success does *not* mint JWT tokens locally. It authorizes access to securely stored credentials in `flutter_secure_storage` (Android Keystore / iOS Keychain) to sign outgoing requests.

---

## 3. Device Integrity & Anti-Tamper Engine

The `DeviceIntegrityService` conducts non-invasive, runtime device integrity checks:

### 3.1 Root & Privilege Escalation Probing
- Scans filesystem for standard privilege escalation binaries:
  - `/system/bin/su`
  - `/system/xbin/su`
  - `/sbin/su`
  - `/system/su`
  - `/system/bin/failsafe/su`
  - `/data/local/xbin/su`
  - `/data/local/bin/su`
  - `/system/sd/xbin/su`
  - `/system/bin/magisk`
  - `/system/xbin/magisk`
- Checks for root management packages (e.g. SuperSU, Magisk Manager).
- Inspects Android OS build tags for non-release signatures (`test-keys` vs `release-keys`).

### 3.2 Debugger & Reverse Engineering Defenses
- Detects whether application is running with `kDebugMode` active.
- Detects active ADB debugger attachments in enterprise release profiles.
- Produces an immutable `DeviceIntegrityReport` attached to edge telemetry headers (`X-Device-Integrity`).

---

## 4. Sensitive Surface & Screen Protection

1. **Android `FLAG_SECURE`:**
   In production builds, `MainActivity.kt` enables `WindowManager.LayoutParams.FLAG_SECURE`:
   - Prevents screen captures and screen recordings of patient-specific delivery addresses or high-value consignment manifests.
   - Prevents application thumbnail previews from rendering in Android Recents / App Switcher.
2. **Network Security Configuration:**
   - Plaintext HTTP traffic is blocked via Android Network Security Config.
   - Strict TLS 1.3/1.2 cipher suites enforced for all backend communication.

---

## 5. Enterprise Mobility Management (MDM / EMM) Readiness

The Aserona mobile package is architected for zero-touch deployment via Enterprise Mobility Management platforms:
- **Microsoft Intune:** Fully compatible with Intune App Protection policies and App Wrapping.
- **VMware Workspace ONE (AirWatch):** Compatible with Android Enterprise Managed Google Play private publishing and Managed Configurations (AppConfig).
- **SOTI MobiControl:** Supports Zebra MX / Honeywell enterprise staged barcode enrollment.

