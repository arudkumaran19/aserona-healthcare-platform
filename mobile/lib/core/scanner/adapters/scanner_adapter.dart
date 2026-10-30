import '../models/scanner_models.dart';

abstract class ScannerAdapter {
  ScannerSource get source;
  Stream<ScannerResult> get scanStream;
  Future<bool> initialize();
  Future<void> triggerSoftScan();
  Future<void> dispose();
}

