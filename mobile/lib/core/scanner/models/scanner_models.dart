import 'package:flutter/foundation.dart';

enum ScannerSource {
  camera,
  zebraDataWedge,
  honeywellIntent,
  manualInput,
  simulated,
}

@immutable
class Gs1BarcodeData {
  final String? gtin;
  final String? batchNumber;
  final DateTime? expirationDate;
  final String? serialNumber;
  final String? sscc;
  final DateTime? productionDate;
  final DateTime? packagingDate;
  final DateTime? bestBeforeDate;
  final Map<String, String> additionalAis;
  final bool isGs1Compliant;
  final String raw;

  const Gs1BarcodeData({
    this.gtin,
    this.batchNumber,
    this.expirationDate,
    this.serialNumber,
    this.sscc,
    this.productionDate,
    this.packagingDate,
    this.bestBeforeDate,
    this.additionalAis = const {},
    this.isGs1Compliant = false,
    required this.raw,
  });

  @override
  String toString() =>
      'Gs1BarcodeData(gtin: $gtin, batch: $batchNumber, exp: $expirationDate, sn: $serialNumber, sscc: $sscc, compliant: $isGs1Compliant)';
}

@immutable
class ScannerResult {
  final String raw;
  final ScannerSource source;
  final DateTime timestamp;
  final Gs1BarcodeData parsed;
  final String? symbology;

  const ScannerResult({
    required this.raw,
    required this.source,
    required this.timestamp,
    required this.parsed,
    this.symbology,
  });

  String get effectiveBatchNumber => parsed.batchNumber ?? raw.trim();
  String get effectiveTrackingNumber => raw.trim();

  @override
  String toString() =>
      'ScannerResult(raw: $raw, source: $source, parsed: $parsed, symbology: $symbology)';
}

@immutable
class ScannerConfiguration {
  final bool enableZebra;
  final bool enableHoneywell;
  final bool enableHapticFeedback;
  final int deduplicateWindowMs;

  const ScannerConfiguration({
    this.enableZebra = true,
    this.enableHoneywell = true,
    this.enableHapticFeedback = true,
    this.deduplicateWindowMs = 600,
  });
}

enum ScannerStatus {
  disconnected,
  initializing,
  connected,
  error,
}

@immutable
class ScannerConnectionStatus {
  final ScannerStatus status;
  final ScannerSource activeSource;
  final String? details;

  const ScannerConnectionStatus({
    required this.status,
    required this.activeSource,
    this.details,
  });

  bool get isReady => status == ScannerStatus.connected;
}
