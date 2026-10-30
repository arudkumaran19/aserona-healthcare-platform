import 'dart:typed_data';
import 'package:flutter_test/flutter_test.dart';
import 'package:aserona_mobile/core/cold_chain/models/ble_telemetry_models.dart';
import 'package:aserona_mobile/core/cold_chain/parsers/temperature_telemetry_parser.dart';
import 'package:aserona_mobile/core/cold_chain/services/cold_chain_telemetry_service.dart';

void main() {
  group('TemperatureTelemetryParser Tests', () {
    test('Parses GATT 0x2A6E 16-bit integer temperature correctly', () {
      // 420 in 0.01°C = 4.20°C
      // 420 = 0x01A4 -> little endian: [0xA4, 0x01]
      final raw = Uint8List.fromList([0xA4, 0x01]);
      final temp = TemperatureTelemetryParser.parseGatt0x2A6E(raw);
      expect(temp, 4.20);
    });

    test('Parses GATT 0x2A6E sub-zero temperature correctly', () {
      // -150 in 0.01°C = -1.50°C
      // -150 in 16-bit signed = 0xFF6A -> little endian: [0x6A, 0xFF]
      final raw = Uint8List.fromList([0x6A, 0xFF]);
      final temp = TemperatureTelemetryParser.parseGatt0x2A6E(raw);
      expect(temp, -1.50);
    });

    test('Correctly evaluates cold-chain safety corridor (2°C - 8°C)', () {
      expect(
        TemperatureTelemetryParser.evaluateSeverity(4.5),
        ExcursionSeverity.normal,
      );
      expect(
        TemperatureTelemetryParser.evaluateSeverity(2.0),
        ExcursionSeverity.normal,
      );
      expect(
        TemperatureTelemetryParser.evaluateSeverity(8.0),
        ExcursionSeverity.normal,
      );
      expect(
        TemperatureTelemetryParser.evaluateSeverity(9.5),
        ExcursionSeverity.warningHigh,
      );
      expect(
        TemperatureTelemetryParser.evaluateSeverity(13.2),
        ExcursionSeverity.criticalHigh,
      );
      expect(
        TemperatureTelemetryParser.evaluateSeverity(1.2),
        ExcursionSeverity.warningLow,
      );
      expect(
        TemperatureTelemetryParser.evaluateSeverity(-3.0),
        ExcursionSeverity.criticalLow,
      );
    });
  });

  group('ColdChainTelemetryService Tests', () {
    late ColdChainTelemetryService service;

    setUp(() {
      service = ColdChainTelemetryService();
    });

    test('Records observation and detects thermal excursion', () async {
      ColdChainTelemetryReading? excursionReceived;
      final sub = service.excursionAlertStream.listen((r) => excursionReceived = r);

      // Normal reading
      final normal = service.recordTelemetryPoint(
        deviceId: 'TEST-LOGGER-01',
        shipmentId: 'TRF-TEST-001',
        temperatureCelsius: 4.8,
      );
      expect(normal.isExcursion, isFalse);
      expect(normal.isNormalCorridor, isTrue);

      // Excursion reading (9.8°C > 8.0°C)
      final excursion = service.recordTelemetryPoint(
        deviceId: 'TEST-LOGGER-01',
        shipmentId: 'TRF-TEST-001',
        temperatureCelsius: 9.8,
      );
      expect(excursion.isExcursion, isTrue);
      expect(excursion.severity, ExcursionSeverity.warningHigh);

      await Future<void>.delayed(const Duration(milliseconds: 20));
      expect(excursionReceived, isNotNull);
      expect(excursionReceived!.temperatureCelsius, 9.8);

      await sub.cancel();
    });
  });
}

