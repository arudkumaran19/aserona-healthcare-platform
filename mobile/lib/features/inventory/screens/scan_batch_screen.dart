import 'dart:async';
import 'package:flutter/material.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import '../../../core/scanner/models/scanner_models.dart';
import '../../../core/scanner/services/scanner_service.dart';
import 'batch_detail_screen.dart';

class ScanBatchScreen extends StatefulWidget {
  const ScanBatchScreen({super.key});
  @override
  State<ScanBatchScreen> createState() => _ScanBatchScreenState();
}

class _ScanBatchScreenState extends State<ScanBatchScreen> {
  final controller = TextEditingController();
  final ScannerService _scannerService = ScannerService();
  StreamSubscription<ScannerResult>? _scannerSubscription;

  bool handled = false;
  String feedback = '';
  ScannerSource _lastSource = ScannerSource.camera;

  @override
  void initState() {
    super.initState();
    _scannerSubscription = _scannerService.scanStream.listen((result) {
      if (!mounted) return;
      _lastSource = result.source;
      openBatch(result.effectiveBatchNumber);
    });
  }

  Future<void> openBatch(String raw) async {
    final value = raw.trim();
    if (handled) return;
    if (value.isEmpty) {
      setState(() => feedback =
          'No batch number was found. Scan again or enter it below.');
      return;
    }
    setState(() {
      handled = true;
      feedback = 'Batch $value found (${_getSourceLabel(_lastSource)}). Loading details…';
    });
    await Navigator.push(
        context,
        MaterialPageRoute(
            builder: (_) => BatchDetailScreen(batchNumber: value)));
    if (mounted) {
      setState(() {
        handled = false;
        feedback = 'Ready to scan another batch.';
      });
    }
  }

  String _getSourceLabel(ScannerSource source) {
    switch (source) {
      case ScannerSource.zebraDataWedge:
        return 'Zebra Laser';
      case ScannerSource.honeywellIntent:
        return 'Honeywell Scanner';
      case ScannerSource.camera:
        return 'Camera Scan';
      case ScannerSource.manualInput:
        return 'Manual Entry';
      case ScannerSource.simulated:
        return 'Simulated Hardware';
    }
  }

  @override
  void dispose() {
    _scannerSubscription?.cancel();
    controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(
          title: const Text('Scan batch'),
          actions: [
            Container(
              margin: const EdgeInsets.only(right: 12),
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              decoration: BoxDecoration(
                color: Colors.teal.shade50,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: Colors.teal.shade300),
              ),
              child: Row(
                children: [
                  Icon(Icons.sensors, size: 14, color: Colors.teal.shade800),
                  const SizedBox(width: 4),
                  Text(
                    'HW Scanner Ready',
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w600,
                      color: Colors.teal.shade900,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
        body: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(children: [
            SizedBox(
                height: 240,
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(12),
                  child: MobileScanner(onDetect: (capture) {
                    final value = capture.barcodes.firstOrNull?.rawValue;
                    if (value != null) {
                      _scannerService.cameraAdapter.onCameraBarcodeDetected(value);
                    }
                  }),
                )),
            const SizedBox(height: 16),
            const Text(
              'Hardware Laser / 2D DataMatrix Camera Feed',
              style: TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
            ),
            const SizedBox(height: 8),
            TextField(
                controller: controller,
                decoration: const InputDecoration(
                    labelText: 'Manual batch number fallback',
                    border: OutlineInputBorder())),
            const SizedBox(height: 8),
            FilledButton.icon(
                onPressed: handled
                    ? null
                    : () {
                        _lastSource = ScannerSource.manualInput;
                        openBatch(controller.text);
                      },
                icon: const Icon(Icons.search),
                label: const Text('Retrieve stock')),
            if (feedback.isNotEmpty)
              Padding(
                  padding: const EdgeInsets.only(top: 12),
                  child: Text(feedback, textAlign: TextAlign.center)),
          ]),
        ),
      );
}
