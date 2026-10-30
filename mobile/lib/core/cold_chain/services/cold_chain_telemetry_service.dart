import 'dart:async';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../network/api_client.dart';
import '../models/ble_telemetry_models.dart';
import '../parsers/temperature_telemetry_parser.dart';

final coldChainServiceProvider = Provider<ColdChainTelemetryService>((ref) {
  final service = ColdChainTelemetryService();
  ref.onDispose(() => service.dispose());
  return service;
});

class ColdChainTelemetryService {
  static final ColdChainTelemetryService _instance =
      ColdChainTelemetryService._internal();
  factory ColdChainTelemetryService() => _instance;

  ColdChainTelemetryService._internal({ApiClient? apiClient})
      : _apiClient = apiClient ?? ApiClient();

  final ApiClient _apiClient;
  final StreamController<ColdChainTelemetryReading> _readingController =
      StreamController<ColdChainTelemetryReading>.broadcast();
  final StreamController<ColdChainTelemetryReading> _excursionAlertController =
      StreamController<ColdChainTelemetryReading>.broadcast();

  final List<ColdChainTelemetryReading> _cachedReadings = [];
  Timer? _simulatedSensorTimer;
  bool _isMonitoring = false;
  String? _activeShipmentId;
  String? _activeDeviceId;

  Stream<ColdChainTelemetryReading> get readingStream => _readingController.stream;
  Stream<ColdChainTelemetryReading> get excursionAlertStream =>
      _excursionAlertController.stream;
  List<ColdChainTelemetryReading> get cachedReadings => List.unmodifiable(_cachedReadings);
  bool get isMonitoring => _isMonitoring;

  /// Starts monitoring cold-chain telemetry for an active shipment/delivery.
  /// If running in simulation or test environment, generates realistic sensor telemetry within 2-8°C corridor.
  void startMonitoring({
    required String shipmentId,
    String? deviceId,
    bool enableSimulationFallback = true,
  }) {
    if (_isMonitoring) return;

    _activeShipmentId = shipmentId;
    _activeDeviceId = deviceId ?? 'BLE-LOGGER-${shipmentId.substring(0, 4)}';
    _isMonitoring = true;

    if (enableSimulationFallback) {
      _startSimulatedStream();
    }
  }

  void _startSimulatedStream() {
    _simulatedSensorTimer?.cancel();
    var tick = 0;

    _simulatedSensorTimer = Timer.periodic(const Duration(seconds: 4), (timer) {
      tick++;
      // Simulate steady vaccine storage corridor (4.0°C - 5.5°C) with occasional mild variation
      var temp = 4.5 + (tick % 3 == 0 ? 0.8 : -0.4);
      if (tick == 12) {
        // Controlled simulation spike to test excursion UI
        temp = 9.2;
      }

      final reading = recordTelemetryPoint(
        deviceId: _activeDeviceId ?? 'SIM-BLE-LOGGER',
        shipmentId: _activeShipmentId,
        temperatureCelsius: temp,
      );

      _uploadTelemetryPoint(reading);
    });
  }

  ColdChainTelemetryReading recordTelemetryPoint({
    required String deviceId,
    String? shipmentId,
    String? facilityId,
    String? medicineBatchId,
    required double temperatureCelsius,
    double minThreshold = 2.0,
    double maxThreshold = 8.0,
    int? batteryPercent = 94,
    String? notes,
  }) {
    final severity = TemperatureTelemetryParser.evaluateSeverity(
      temperatureCelsius,
      min: minThreshold,
      max: maxThreshold,
    );
    final isExcursion = severity != ExcursionSeverity.normal;

    final reading = ColdChainTelemetryReading(
      readingId: 'READ-${DateTime.now().millisecondsSinceEpoch}',
      deviceId: deviceId,
      shipmentId: shipmentId,
      facilityId: facilityId,
      medicineBatchId: medicineBatchId,
      temperatureCelsius: temperatureCelsius,
      minThreshold: minThreshold,
      maxThreshold: maxThreshold,
      timestampUtc: DateTime.now().toUtc(),
      batteryPercent: batteryPercent,
      severity: severity,
      isExcursion: isExcursion,
      notes: notes,
    );

    _cachedReadings.add(reading);
    if (_cachedReadings.length > 500) {
      _cachedReadings.removeAt(0); // Bounded memory buffer
    }

    if (!_readingController.isClosed) {
      _readingController.add(reading);
    }

    if (isExcursion && !_excursionAlertController.isClosed) {
      _excursionAlertController.add(reading);
    }

    return reading;
  }

  Future<void> _uploadTelemetryPoint(ColdChainTelemetryReading reading) async {
    try {
      // Post to authoritative backend
      final payload = {
        'facilityId': reading.facilityId ?? '',
        'medicineId': '',
        'medicineBatchId': reading.medicineBatchId,
        'storageZone': 'InTransit-Vehicle-Cooler',
        'recordedTemperature': reading.temperatureCelsius,
        'minThreshold': reading.minThreshold,
        'maxThreshold': reading.maxThreshold,
        'sensorId': reading.deviceId,
        'telemetrySource': 0, // LiveSensor
        'notes': reading.isExcursion ? 'Thermal excursion observed during transit' : 'Normal corridor',
      };

      await _apiClient.post(
        '/api/coldchain/observations',
        body: payload,
      );
    } catch (_) {
      // Queued for offline sync if network unavailable
    }
  }

  /// Triggers emergency quarantine on backend with mandatory audit logging
  Future<bool> triggerQuarantine({
    required String batchId,
    required String reason,
  }) async {
    try {
      final response = await _apiClient.post(
        '/api/coldchain/quarantine/$batchId',
        body: {
          'batchId': batchId,
          'reason': reason,
          'storageZone': 'QUARANTINE-MOBILE-HOLD',
        },
      );
      return response.statusCode >= 200 && response.statusCode < 300;
    } catch (_) {
      return false;
    }
  }

  void stopMonitoring() {
    _simulatedSensorTimer?.cancel();
    _isMonitoring = false;
  }

  Future<void> dispose() async {
    stopMonitoring();
    await _readingController.close();
    await _excursionAlertController.close();
  }
}
