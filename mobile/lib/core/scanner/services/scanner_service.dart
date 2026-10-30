import 'dart:async';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../adapters/camera_scanner_adapter.dart';
import '../adapters/honeywell_scanner_adapter.dart';
import '../adapters/scanner_adapter.dart';
import '../adapters/zebra_datawedge_adapter.dart';
import '../models/scanner_models.dart';

final scannerServiceProvider = Provider<ScannerService>((ref) {
  final service = ScannerService();
  ref.onDispose(() => service.dispose());
  return service;
});

class ScannerService {
  static final ScannerService _instance = ScannerService._internal();
  factory ScannerService() => _instance;

  ScannerService._internal() {
    _initAdapters();
  }

  final ZebraDataWedgeAdapter zebraAdapter = ZebraDataWedgeAdapter();
  final HoneywellScannerAdapter honeywellAdapter = HoneywellScannerAdapter();
  final CameraScannerAdapter cameraAdapter = CameraScannerAdapter();

  final StreamController<ScannerResult> _scanStreamController =
      StreamController<ScannerResult>.broadcast();
  final StreamController<ScannerConnectionStatus> _statusStreamController =
      StreamController<ScannerConnectionStatus>.broadcast();

  final List<StreamSubscription> _subscriptions = [];
  ScannerConfiguration _configuration = const ScannerConfiguration();

  String? _lastScannedValue;
  DateTime? _lastScannedTime;

  Stream<ScannerResult> get scanStream => _scanStreamController.stream;
  Stream<ScannerConnectionStatus> get statusStream => _statusStreamController.stream;
  ScannerConfiguration get configuration => _configuration;

  void updateConfiguration(ScannerConfiguration config) {
    _configuration = config;
  }

  void _initAdapters() {
    final adapters = <ScannerAdapter>[zebraAdapter, honeywellAdapter, cameraAdapter];

    for (final adapter in adapters) {
      adapter.initialize();
      final sub = adapter.scanStream.listen(_handleIncomingScan);
      _subscriptions.add(sub);
    }

    _statusStreamController.add(
      const ScannerConnectionStatus(
        status: ScannerStatus.connected,
        activeSource: ScannerSource.zebraDataWedge,
        details: 'Hardware and camera scanners ready',
      ),
    );
  }

  void _handleIncomingScan(ScannerResult result) {
    final now = DateTime.now();

    // Deduplication check
    if (_lastScannedValue == result.raw && _lastScannedTime != null) {
      final diff = now.difference(_lastScannedTime!).inMilliseconds;
      if (diff < _configuration.deduplicateWindowMs) {
        // Suppress duplicate scan within deduplication window
        return;
      }
    }

    _lastScannedValue = result.raw;
    _lastScannedTime = now;

    // Provide haptic feedback for industrial warehouse environment
    if (_configuration.enableHapticFeedback) {
      try {
        HapticFeedback.mediumImpact();
      } catch (_) {
        // Safe fallback in tests or devices without vibrator
      }
    }

    if (!_scanStreamController.isClosed) {
      _scanStreamController.add(result);
    }
  }

  /// Programmatic scan trigger (for testing or UI manual entry)
  void injectScan(String rawBarcode, {ScannerSource source = ScannerSource.manualInput, String? symbology}) {
    zebraAdapter.simulateScan(rawBarcode, symbology: symbology);
  }

  Future<void> dispose() async {
    for (final sub in _subscriptions) {
      await sub.cancel();
    }
    _subscriptions.clear();
    await zebraAdapter.dispose();
    await honeywellAdapter.dispose();
    await cameraAdapter.dispose();
    await _scanStreamController.close();
    await _statusStreamController.close();
  }
}

