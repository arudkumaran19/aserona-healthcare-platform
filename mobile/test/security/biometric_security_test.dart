import 'package:flutter_test/flutter_test.dart';
import 'package:aserona_mobile/core/security/services/biometric_auth_service.dart';
import 'package:aserona_mobile/core/security/services/device_integrity_service.dart';

void main() {
  group('DeviceIntegrityService Tests', () {
    test('Assesses device integrity without crashing in test environment', () async {
      final service = DeviceIntegrityService();
      final report = await service.assessIntegrity();

      expect(report, isNotNull);
      expect(report.isRootedOrJailbroken, isFalse);
      expect(report.assessedAt, isNotNull);
    });
  });

  group('BiometricAuthService Tests', () {
    test('Handles missing biometric hardware gracefully in headless test', () async {
      final service = BiometricAuthService();
      final isAvailable = await service.isBiometricAvailable();

      // In unit test environment, biometrics should report false safely without throwing
      expect(isAvailable, isFalse);

      final authResult = await service.authenticate();
      expect(authResult, isFalse);
    });
  });
}

