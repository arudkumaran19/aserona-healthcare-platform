import 'package:flutter/foundation.dart';

enum BleDeviceModelType {
  tempTaleBle,
  inTempBle,
  standardGattHealthThermometer,
  genericTemperatureSensor,
  simulatedLogger,
}

enum ExcursionSeverity {
  normal,
  warningHigh,
  criticalHigh,
  warningLow,
  criticalLow,
}

@immutable
class BleDiscoveredDevice {
  final String deviceId; // MAC address or UUID
  final String name;
  final int rssi;
  final BleDeviceModelType modelType;
  final bool isSupported;
  final DateTime lastSeen;

  const BleDiscoveredDevice({
    required this.deviceId,
    required this.name,
    required this.rssi,
    required this.modelType,
    required this.isSupported,
    required this.lastSeen,
  });

  @override
  String toString() =>
      'BleDiscoveredDevice(id: $deviceId, name: $name, rssi: $rssi, type: $modelType)';
}

@immutable
class ColdChainTelemetryReading {
  final String readingId;
  final String deviceId;
  final String? shipmentId;
  final String? facilityId;
  final String? medicineBatchId;
  final double temperatureCelsius;
  final double minThreshold;
  final double maxThreshold;
  final DateTime timestampUtc;
  final int? batteryPercent;
  final ExcursionSeverity severity;
  final bool isExcursion;
  final String? notes;

  const ColdChainTelemetryReading({
    required this.readingId,
    required this.deviceId,
    this.shipmentId,
    this.facilityId,
    this.medicineBatchId,
    required this.temperatureCelsius,
    this.minThreshold = 2.0,
    this.maxThreshold = 8.0,
    required this.timestampUtc,
    this.batteryPercent,
    required this.severity,
    required this.isExcursion,
    this.notes,
  });

  bool get isNormalCorridor => temperatureCelsius >= minThreshold && temperatureCelsius <= maxThreshold;

  Map<String, dynamic> toJson() => {
        'readingId': readingId,
        'deviceId': deviceId,
        'shipmentId': shipmentId,
        'facilityId': facilityId,
        'medicineBatchId': medicineBatchId,
        'recordedTemperature': temperatureCelsius,
        'minThreshold': minThreshold,
        'maxThreshold': maxThreshold,
        'observationTimeUtc': timestampUtc.toIso8601String(),
        'batteryPercent': batteryPercent,
        'isExcursion': isExcursion,
        'telemetrySource': 'MobileBle',
        'notes': notes,
      };

  @override
  String toString() =>
      'ColdChainTelemetryReading(temp: ${temperatureCelsius.toStringAsFixed(1)}°C, corridor: $minThreshold-$maxThreshold°C, excursion: $isExcursion)';
}

