import 'package:flutter_test/flutter_test.dart';
import 'package:aserona_mobile/core/scanner/models/scanner_models.dart';
import 'package:aserona_mobile/core/scanner/services/scanner_service.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('ScannerService & Hardware Adapter Tests', () {
    late ScannerService service;

    setUp(() {
      service = ScannerService();
      service.updateConfiguration(
        const ScannerConfiguration(
          enableHapticFeedback: false, // Disable vibration in unit tests
          deduplicateWindowMs: 400,
        ),
      );
    });

    test('Receives and parses simulated Zebra DataWedge scan', () async {
      ScannerResult? received;
      final sub = service.scanStream.listen((res) => received = res);

      const testBarcode = '(01)00300933147012(17)261231(10)LOT-ZEBRA-01';
      service.zebraAdapter.simulateScan(testBarcode);

      await Future<void>.delayed(const Duration(milliseconds: 50));

      expect(received, isNotNull);
      expect(received!.source, ScannerSource.zebraDataWedge);
      expect(received!.parsed.batchNumber, 'LOT-ZEBRA-01');
      expect(received!.parsed.gtin, '00300933147012');

      await sub.cancel();
    });

    test('Receives and parses simulated Honeywell scan', () async {
      ScannerResult? received;
      final sub = service.scanStream.listen((res) => received = res);

      const testBarcode = 'LOT-HONEYWELL-99';
      service.honeywellAdapter.simulateScan(testBarcode);

      await Future<void>.delayed(const Duration(milliseconds: 50));

      expect(received, isNotNull);
      expect(received!.source, ScannerSource.honeywellIntent);
      expect(received!.effectiveBatchNumber, 'LOT-HONEYWELL-99');

      await sub.cancel();
    });

    test('Suppresses duplicate scans within deduplication window', () async {
      final receivedList = <ScannerResult>[];
      final sub = service.scanStream.listen(receivedList.add);

      const barcode = 'LOT-RAPID-SCAN';
      // First scan
      service.zebraAdapter.simulateScan(barcode);
      // Immediate duplicate scan within 400ms window
      service.zebraAdapter.simulateScan(barcode);

      await Future<void>.delayed(const Duration(milliseconds: 50));

      // Should only have received 1 scan
      expect(receivedList.length, 1);

      // Wait past debounce window
      await Future<void>.delayed(const Duration(milliseconds: 450));

      // Third scan after window expires
      service.zebraAdapter.simulateScan(barcode);
      await Future<void>.delayed(const Duration(milliseconds: 50));

      expect(receivedList.length, 2);

      await sub.cancel();
    });
  });
}
