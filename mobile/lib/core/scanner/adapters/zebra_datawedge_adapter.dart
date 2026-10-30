import 'dart:async';
import 'package:flutter/services.dart';
import '../models/scanner_models.dart';
import '../parsers/gs1_datamatrix_parser.dart';
import 'scanner_adapter.dart';

class ZebraDataWedgeAdapter implements ScannerAdapter {
  static const EventChannel _eventChannel =
      EventChannel('com.aserona.mobile/scanner_events');
  static const MethodChannel _commandChannel =
      MethodChannel('com.aserona.mobile/scanner_commands');

  final StreamController<ScannerResult> _streamController =
      StreamController<ScannerResult>.broadcast();
  StreamSubscription? _eventSubscription;
  bool _isInitialized = false;

  @override
  ScannerSource get source => ScannerSource.zebraDataWedge;

  @override
  Stream<ScannerResult> get scanStream => _streamController.stream;

  @override
  Future<bool> initialize() async {
    if (_isInitialized) return true;

    try {
      _eventSubscription = _eventChannel.receiveBroadcastStream().listen(
        (dynamic event) {
          if (event is Map) {
            final raw = event['data']?.toString() ?? '';
            final symbology = event['symbology']?.toString();
            final sourceStr = event['source']?.toString();

            // Only process if identified as zebra or generic intent
            if (sourceStr == null || sourceStr == 'zebra' || sourceStr == 'intent') {
              _onBarcodeReceived(raw, symbology: symbology);
            }
          } else if (event is String) {
            _onBarcodeReceived(event);
          }
        },
        onError: (dynamic error) {
          // Logged gracefully without crashing
        },
      );

      // Attempt to configure DataWedge profile via method channel
      try {
        await _commandChannel.invokeMethod('configureZebraDataWedge', {
          'profileName': 'AseronaHealthcare',
          'intentAction': 'com.aserona.SCAN_BROADCAST',
        });
      } catch (_) {
        // MethodChannel may not exist on non-Android or in test environments
      }

      _isInitialized = true;
      return true;
    } catch (_) {
      return false;
    }
  }

  void _onBarcodeReceived(String raw, {String? symbology}) {
    if (raw.trim().isEmpty) return;

    final parsed = Gs1DataMatrixParser.parse(raw);
    final result = ScannerResult(
      raw: raw,
      source: ScannerSource.zebraDataWedge,
      timestamp: DateTime.now(),
      parsed: parsed,
      symbology: symbology ?? 'LABEL-TYPE-DATAMATRIX',
    );

    if (!_streamController.isClosed) {
      _streamController.add(result);
    }
  }

  /// Programmatic scan injection for automated tests and non-hardware environments
  void simulateScan(String rawBarcode, {String? symbology}) {
    _onBarcodeReceived(rawBarcode, symbology: symbology);
  }

  @override
  Future<void> triggerSoftScan() async {
    try {
      await _commandChannel.invokeMethod('triggerZebraSoftScan');
    } catch (_) {
      // Ignore if hardware not present
    }
  }

  @override
  Future<void> dispose() async {
    await _eventSubscription?.cancel();
    await _streamController.close();
    _isInitialized = false;
  }
}

