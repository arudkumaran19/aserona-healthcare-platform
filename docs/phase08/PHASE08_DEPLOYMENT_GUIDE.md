# Aserona Platform  -  Enterprise Mobile Deployment Guide
## Release APK Compilation, MDM Sideloading & Android Enterprise Provisioning

**Phase:** 08  
**Classification:** Enterprise IT Deployment Guide  
**Target Platform:** Android Enterprise (API level 26+, recommended API 30+)  

---

## 1. Prerequisites & Toolchain Verification

Ensure development environment has:
- Flutter SDK: `3.27.1` (or compatible stable channel)
- Dart SDK: `3.6.0+`
- Android SDK Build-Tools: `34.0.0+`
- JDK: `17.0.x` (OpenJDK or Oracle)

---

## 2. Release Build Execution

To generate an optimized, obfuscated production APK:

```bash
cd mobile

# 1. Fetch and verify dependencies
flutter pub get

# 2. Run static analysis gate
flutter analyze

# 3. Execute unit and widget test suite
flutter test

# 4. Compile release APK with split per ABI (optional for size reduction)
flutter build apk --release --split-per-abi

# Alternatively, compile universal standalone APK for staging side-loading:
flutter build apk --release
```

Output Artifact:
`mobile/build/app/outputs/flutter-apk/app-release.apk` (or ABI-specific APKs in the same directory).

---

## 3. Required Android Permissions

The `AndroidManifest.xml` (`mobile/android/app/src/main/AndroidManifest.xml`) requests permissions essential for warehouse operations:

| Permission | Technical Purpose |
|---|---|
| `android.permission.INTERNET` | Communication with authoritative backend API |
| `android.permission.ACCESS_NETWORK_STATE` | Network state detection for `SyncCoordinator` |
| `android.permission.VIBRATE` | Tactile haptic feedback on successful barcode decoding |
| `android.permission.CAMERA` | Fallback barcode scanning on consumer smartphones |
| `android.permission.USE_BIOMETRIC` | Biometric authentication prompt for sensitive workflows |
| `android.permission.USE_FINGERPRINT` | Legacy biometric fallback for Android 9 and below |
| `android.permission.BLUETOOTH` | BLE cold-chain sensor discovery (legacy devices) |
| `android.permission.BLUETOOTH_ADMIN` | BLE connection management (legacy devices) |
| `android.permission.BLUETOOTH_SCAN` | Android 12+ runtime BLE sensor discovery |
| `android.permission.BLUETOOTH_CONNECT` | Android 12+ runtime BLE sensor GATT reading |

---

## 4. Enterprise Sideloading & MDM Distribution

### 4.1 USB ADB Sideloading (Testing & Staging Handhelds)
Connect Zebra/Honeywell terminal via USB with developer mode enabled:
```bash
# Verify device connection
adb devices

# Install APK granting all requested permissions
adb install -r -g mobile/build/app/outputs/flutter-apk/app-release.apk

# Launch Aserona Mobile
adb shell am start -n com.aserona.mobile/com.aserona.mobile.MainActivity
```

### 4.2 Microsoft Intune Line-of-Business (LOB) App Deployment
1. Log in to **Microsoft Intune Admin Center**.
2. Navigate to **Apps > Android > Add**.
3. Select App Type: **Line-of-business app**.
4. Upload `app-release.apk`.
5. Configure App Information:
   - **Name:** Aserona Mobile Logistics
   - **Description:** Industrial edge healthcare logistics & cold-chain application.
   - **Publisher:** Aserona Health Technologies
   - **Minimum Operating System:** Android 8.0 (Oreo)
6. Assign to Target Device Groups (e.g., `Zebra-Warehouse-Handhelds`).
7. Intune will silently push the application to enrolled devices.

