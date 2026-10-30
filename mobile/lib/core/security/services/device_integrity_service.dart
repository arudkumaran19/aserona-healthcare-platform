import 'dart:io';
import 'package:flutter/foundation.dart';

enum DeviceSecurityRisk {
  secure,
  lowRisk,
  elevatedRisk,
  compromised,
}

@immutable
class DeviceIntegrityReport {
  final bool isRootedOrJailbroken;
  final bool isDebugBuild;
  final DeviceSecurityRisk riskLevel;
  final List<String> findings;
  final DateTime assessedAt;

  const DeviceIntegrityReport({
    required this.isRootedOrJailbroken,
    required this.isDebugBuild,
    required this.riskLevel,
    required this.findings,
    required this.assessedAt,
  });

  bool get isCompliant => riskLevel == DeviceSecurityRisk.secure || riskLevel == DeviceSecurityRisk.lowRisk;

  @override
  String toString() =>
      'DeviceIntegrityReport(risk: $riskLevel, root: $isRootedOrJailbroken, debug: $isDebugBuild, findings: $findings)';
}

class DeviceIntegrityService {
  static final DeviceIntegrityService _instance = DeviceIntegrityService._internal();
  factory DeviceIntegrityService() => _instance;
  DeviceIntegrityService._internal();

  static const List<String> _androidSuPaths = [
    '/system/bin/su',
    '/system/xbin/su',
    '/sbin/su',
    '/system/sd/xbin/su',
    '/system/bin/failsafe/su',
    '/data/local/xbin/su',
    '/data/local/bin/su',
    '/data/local/su',
  ];

  Future<DeviceIntegrityReport> assessIntegrity() async {
    final findings = <String>[];
    bool isRooted = false;

    // 1. Check for debug / development mode
    const isDebug = kDebugMode;
    if (isDebug) {
      findings.add('Application running in debug / development mode');
    }

    // 2. Check for root binaries on Android
    if (!kIsWeb && Platform.isAndroid) {
      for (final path in _androidSuPaths) {
        try {
          final file = File(path);
          if (file.existsSync()) {
            isRooted = true;
            findings.add('Superuser binary detected at: $path');
            break;
          }
        } catch (_) {
          // File access exceptions expected under sandbox permissions
        }
      }
    }

    // 3. Determine risk classification
    DeviceSecurityRisk risk = DeviceSecurityRisk.secure;
    if (isRooted) {
      risk = DeviceSecurityRisk.compromised;
    } else if (isDebug) {
      risk = DeviceSecurityRisk.lowRisk;
    }

    return DeviceIntegrityReport(
      isRootedOrJailbroken: isRooted,
      isDebugBuild: isDebug,
      riskLevel: risk,
      findings: findings,
      assessedAt: DateTime.now().toUtc(),
    );
  }
}
