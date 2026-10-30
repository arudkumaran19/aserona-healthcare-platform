import 'dart:async';
import '../models/scanner_models.dart';
import '../parsers/gs1_datamatrix_parser.dart';
import 'scanner_adapter.dart';

class CameraScannerAdapter implements ScannerAdapter {
  final StreamController<ScannerResult> _streamController =
      StreamController<ScannerResult>.broadcast();
  bool _isInitialized = false;
  bool get isInitialized => _isInitialized;

  @override
  ScannerSource get source => ScannerSource.camera;

  @override
  Stream<ScannerResult> get scanStream => _streamController.stream;

  @override
  Future<bool> initialize() async {
    _isInitialized = true;
    return true;
  }

  void onCameraBarcodeDetected(String rawBarcode, {String? symbology}) {
    if (rawBarcode.trim().isEmpty) return;

    final parsed = Gs1DataMatrixParser.parse(rawBarcode);
    final result = ScannerResult(
      raw: rawBarcode,
      source: ScannerSource.camera,
      timestamp: DateTime.now(),
      parsed: parsed,
      symbology: symbology ?? 'CAMERA_BARCODE',
    );

    if (!_streamController.isClosed) {
      _streamController.add(result);
    }
  }

  @override
  Future<void> triggerSoftScan() async {
    // Camera trigger handled by UI widget
  }

  @override
  Future<void> dispose() async {
    await _streamController.close();
    _isInitialized = false;
  }
}
