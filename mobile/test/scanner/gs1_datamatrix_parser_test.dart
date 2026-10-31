import 'package:flutter_test/flutter_test.dart';
import 'package:aserona_mobile/core/scanner/parsers/gs1_datamatrix_parser.dart';

void main() {
  group('Gs1DataMatrixParser Tests', () {
    test('Correctly parses bracketed GS1 healthcare barcode', () {
      const raw = '(01)00300933147012(17)261130(10)LOT-2026-A12(21)SN-99882';
      final result = Gs1DataMatrixParser.parse(raw);

      expect(result.isGs1Compliant, isTrue);
      expect(result.gtin, '00300933147012');
      expect(result.batchNumber, 'LOT-2026-A12');
      expect(result.serialNumber, 'SN-99882');
      expect(result.expirationDate, DateTime(2026, 11, 30));
    });

    test('Correctly parses continuous GS1 stream with FNC1 / group separators', () {
      const raw = '01003009331470121726081510BATCH-9941\x1D21SN-7711';
      final result = Gs1DataMatrixParser.parse(raw);

      expect(result.isGs1Compliant, isTrue);
      expect(result.gtin, '00300933147012');
      expect(result.expirationDate, DateTime(2026, 8, 15));
      expect(result.batchNumber, 'BATCH-9941');
      expect(result.serialNumber, 'SN-7711');
    });

    test('Correctly parses GS1 AI 00 SSCC-18 logistics unit barcode', () {
      const raw = '(00)106141411234567890';
      final result = Gs1DataMatrixParser.parse(raw);

      expect(result.isGs1Compliant, isTrue);
      expect(result.sscc, '106141411234567890');
    });

    test('Correctly parses continuous GS1 stream with SSCC and Production/Packaging dates', () {
      const raw = '001061414112345678901126011513260120';
      final result = Gs1DataMatrixParser.parse(raw);

      expect(result.isGs1Compliant, isTrue);
      expect(result.sscc, '106141411234567890');
      expect(result.productionDate, DateTime(2026, 1, 15));
      expect(result.packagingDate, DateTime(2026, 1, 20));
    });

    test('Correctly handles GS1 date with 00 as day (end of month convention)', () {
      // 261100 -> November 2026 (last day: 30)
      const raw = '(01)00300933147012(17)261100(10)LOT-NOV';
      final result = Gs1DataMatrixParser.parse(raw);

      expect(result.expirationDate, DateTime(2026, 11, 30));
    });

    test('Parses pipe-delimited warehouse barcode fallback', () {
      const raw = 'LOT-2026-B88|EXP-2027-04-15|QTY-500';
      final result = Gs1DataMatrixParser.parse(raw);

      expect(result.isGs1Compliant, isTrue);
      expect(result.batchNumber, 'LOT-2026-B88');
      expect(result.expirationDate, DateTime(2027, 4, 15));
    });

    test('Gracefully handles plain unformatted tracking number as non-GS1', () {
      const raw = 'TRK-2026-ASN-8841';
      final result = Gs1DataMatrixParser.parse(raw);

      expect(result.isGs1Compliant, isFalse);
      expect(result.batchNumber, 'TRK-2026-ASN-8841');
      expect(result.raw, 'TRK-2026-ASN-8841');
    });

    test('Gracefully handles empty or whitespace barcode', () {
      final result = Gs1DataMatrixParser.parse('   ');
      expect(result.raw, '');
      expect(result.isGs1Compliant, isFalse);
    });

    test('Strips leading symbology identifier prefixes like ]d2 or ]C1', () {
      const raw = ']d201003009331470121726053110LOT-PRE';
      final result = Gs1DataMatrixParser.parse(raw);

      expect(result.gtin, '00300933147012');
      expect(result.expirationDate, DateTime(2026, 5, 31));
      expect(result.batchNumber, 'LOT-PRE');
    });
  });
}
