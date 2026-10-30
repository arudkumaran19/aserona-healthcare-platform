import 'package:flutter/material.dart';
import '../../../core/theme/app_colors.dart';
import '../models/ble_telemetry_models.dart';

class ColdChainGaugeWidget extends StatelessWidget {
  final ColdChainTelemetryReading? reading;
  final VoidCallback? onTriggerQuarantine;

  const ColdChainGaugeWidget({
    super.key,
    this.reading,
    this.onTriggerQuarantine,
  });

  @override
  Widget build(BuildContext context) {
    final temp = reading?.temperatureCelsius ?? 4.2;
    final isExcursion = reading?.isExcursion ?? false;
    final severity = reading?.severity ?? ExcursionSeverity.normal;
    final deviceId = reading?.deviceId ?? 'BLE-TEMP-LOGGER-01';
    final battery = reading?.batteryPercent ?? 92;

    Color corridorColor = AppColors.success;
    String statusLabel = 'Safe Thermal Corridor';
    IconData statusIcon = Icons.check_circle_outline;

    switch (severity) {
      case ExcursionSeverity.normal:
        corridorColor = AppColors.primaryDark;
        statusLabel = 'Optimal Storage (2°C - 8°C)';
        statusIcon = Icons.ac_unit;
        break;
      case ExcursionSeverity.warningHigh:
      case ExcursionSeverity.warningLow:
        corridorColor = AppColors.warning;
        statusLabel = 'Corridor Warning (${temp > 8.0 ? "High" : "Low"})';
        statusIcon = Icons.warning_amber_rounded;
        break;
      case ExcursionSeverity.criticalHigh:
      case ExcursionSeverity.criticalLow:
        corridorColor = AppColors.error;
        statusLabel = 'CRITICAL THERMAL EXCURSION';
        statusIcon = Icons.error_outline;
        break;
    }

    return Card(
      elevation: 2,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: BorderSide(
          color: isExcursion ? Colors.red.shade300 : Colors.teal.shade200,
          width: isExcursion ? 1.5 : 1.0,
        ),
      ),
      child: Padding(
        padding: const EdgeInsets.all(16.0),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Row(
                  children: [
                    Icon(statusIcon, color: corridorColor, size: 20),
                    const SizedBox(width: 8),
                    const Text(
                      'Cold-Chain Telemetry',
                      style: TextStyle(
                        fontWeight: FontWeight.bold,
                        fontSize: 14,
                        color: AppColors.textPrimary,
                      ),
                    ),
                  ],
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(
                    color: Colors.grey.shade100,
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Row(
                    children: [
                      Icon(Icons.battery_charging_full, size: 14, color: Colors.grey.shade700),
                      const SizedBox(width: 4),
                      Text(
                        '$battery%',
                        style: TextStyle(fontSize: 11, color: Colors.grey.shade800),
                      ),
                    ],
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                // Temperature Display Box
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                  decoration: BoxDecoration(
                    color: isExcursion ? Colors.red.shade50 : Colors.teal.shade50,
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Column(
                    children: [
                      Text(
                        '${temp.toStringAsFixed(1)}°C',
                        style: TextStyle(
                          fontSize: 28,
                          fontWeight: FontWeight.bold,
                          color: corridorColor,
                        ),
                      ),
                      const Text(
                        'Target: 2°C - 8°C',
                        style: TextStyle(
                          fontSize: 10,
                          fontWeight: FontWeight.w500,
                          color: AppColors.textSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 14),
                // Status Description
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        statusLabel,
                        style: TextStyle(
                          fontWeight: FontWeight.bold,
                          fontSize: 13,
                          color: corridorColor,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'Device: $deviceId\nTelemetry: Live BLE Ingestion',
                        style: const TextStyle(fontSize: 11, color: AppColors.textSecondary),
                      ),
                    ],
                  ),
                ),
              ],
            ),
            if (isExcursion) ...[
              const SizedBox(height: 12),
              ElevatedButton.icon(
                onPressed: onTriggerQuarantine,
                icon: const Icon(Icons.shield_outlined, size: 16),
                label: const Text('Initiate Cold-Chain Quarantine'),
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.error,
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(vertical: 10),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
