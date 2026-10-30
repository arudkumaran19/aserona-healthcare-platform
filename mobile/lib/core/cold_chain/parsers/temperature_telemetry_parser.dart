import 'dart:typed_data';
import '../models/ble_telemetry_models.dart';

class TemperatureTelemetryParser {
  /// Standard GATT 0x2A6E: 16-bit signed integer, units in 0.01 degrees Celsius.
  static double parseGatt0x2A6E(Uint8List rawBytes) {
    if (rawBytes.length < 2) {
      throw ArgumentError('GATT 0x2A6E requires at least 2 bytes');
    }
    final byteData = ByteData.sublistView(rawBytes);
    final rawInt = byteData.getInt16(0, Endian.little);
    return rawInt / 100.0;
  }

  /// Standard GATT 0x2A1C (Health Thermometer): Flags byte followed by IEEE 11073 32-bit FLOAT.
  static double parseGatt0x2A1C(Uint8List rawBytes) {
    if (rawBytes.length < 5) {
      throw ArgumentError('GATT 0x2A1C requires at least 5 bytes');
    }
    final flags = rawBytes[0];
    final isFahrenheit = (flags & 0x01) == 0x01;

    final byteData = ByteData.sublistView(rawBytes, 1, 5);
    // IEEE 11073 32-bit float: 8-bit signed exponent, 24-bit signed mantissa
    final mantissa = byteData.getInt32(0, Endian.little) & 0x00FFFFFF;
    var signedMantissa = mantissa;
    if ((mantissa & 0x00800000) != 0) {
      signedMantissa = mantissa - 0x01000000;
    }
    final exponent = byteData.getInt8(3);

    var temp = signedMantissa * _pow10(exponent);
    if (isFahrenheit) {
      temp = (temp - 32.0) * (5.0 / 9.0); // Convert to Celsius
    }
    return double.parse(temp.toStringAsFixed(2));
  }

  /// Evaluates severity based on healthcare cold-chain thresholds (standard 2°C - 8°C)
  static ExcursionSeverity evaluateSeverity(double temp, {double min = 2.0, double max = 8.0}) {
    if (temp > max + 4.0) {
      return ExcursionSeverity.criticalHigh; // > 12°C: rapid denaturation risk
    } else if (temp > max) {
      return ExcursionSeverity.warningHigh; // 8°C - 12°C: thermal excursion
    } else if (temp < min - 2.0) {
      return ExcursionSeverity.criticalLow; // < 0°C: freezing damage risk
    } else if (temp < min) {
      return ExcursionSeverity.warningLow; // 0°C - 2°C: below safety threshold
    }
    return ExcursionSeverity.normal;
  }

  static double _pow10(int exp) {
    double result = 1.0;
    if (exp >= 0) {
      for (int i = 0; i < exp; i++) {
        result *= 10.0;
      }
    } else {
      for (int i = 0; i < -exp; i++) {
        result /= 10.0;
      }
    }
    return result;
  }
}

