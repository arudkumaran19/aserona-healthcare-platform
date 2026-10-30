import 'dart:async';
import 'dart:convert';
import 'package:flutter/material.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/scanner/models/scanner_models.dart';
import '../../../../core/scanner/services/scanner_service.dart';

class AsnReceivingScreen extends StatefulWidget {
  const AsnReceivingScreen({super.key});

  @override
  State<AsnReceivingScreen> createState() => _AsnReceivingScreenState();
}

class _AsnReceivingScreenState extends State<AsnReceivingScreen> {
  final _trackingController = TextEditingController();
  final _notesController = TextEditingController();
  final _apiClient = ApiClient();
  final _scannerService = ScannerService();
  StreamSubscription<ScannerResult>? _scannerSubscription;

  bool _loading = false;
  bool _confirming = false;
  String? _errorMessage;
  String? _successMessage;

  Map<String, dynamic>? _verificationResult;
  Gs1BarcodeData? _lastParsedGs1;
  ScannerSource? _lastScanSource;

  @override
  void initState() {
    super.initState();
    _scannerSubscription = _scannerService.scanStream.listen((result) {
      if (!mounted) return;
      setState(() {
        _lastScanSource = result.source;
        _lastParsedGs1 = result.parsed;
        _trackingController.text = result.effectiveTrackingNumber;
      });
      _verifyTracking();
    });
  }

  @override
  void dispose() {
    _scannerSubscription?.cancel();
    _trackingController.dispose();
    _notesController.dispose();
    super.dispose();
  }

  Future<void> _verifyTracking() async {
    final tracking = _trackingController.text.trim();
    if (tracking.isEmpty) {
      setState(() => _errorMessage = 'Please enter or scan a tracking number.');
      return;
    }

    setState(() {
      _loading = true;
      _errorMessage = null;
      _successMessage = null;
      _verificationResult = null;
    });

    try {
      final response = await _apiClient.get('/api/procurement/receiving/verify/$tracking');
      final data = jsonDecode(response.body);
      setState(() {
        _verificationResult = data as Map<String, dynamic>;
        _loading = false;
      });
    } catch (e) {
      setState(() {
        _errorMessage = 'Failed to verify shipment ASN: $e';
        _loading = false;
      });
    }
  }

  Future<void> _confirmReceipt() async {
    if (_verificationResult == null) return;
    setState(() {
      _confirming = true;
      _errorMessage = null;
    });

    try {
      final tracking = _verificationResult!['trackingNumber'] as String? ?? _trackingController.text.trim();
      final destinationFacilityId = _verificationResult!['destinationFacilityId'] as String? ?? '';
      final discrepancies = _verificationResult!['discrepancies'] as List? ?? [];

      final payload = {
        'trackingNumber': tracking,
        'facilityId': destinationFacilityId,
        'receivingNotes': _notesController.text.trim(),
        'acknowledgedDiscrepancies': discrepancies.isNotEmpty,
      };

      final response = await _apiClient.post(
        '/api/procurement/receiving/confirm',
        body: jsonEncode(payload),
      );

      if (response.statusCode >= 200 && response.statusCode < 300) {
        setState(() {
          _confirming = false;
          _successMessage = 'Physical goods receipt confirmed! Authoritative inventory has been updated.';
          _verificationResult!['status'] = 'Confirmed';
        });
      } else {
        final err = jsonDecode(response.body);
        setState(() {
          _confirming = false;
          _errorMessage = err['message'] ?? 'Failed to confirm goods receipt.';
        });
      }
    } catch (e) {
      setState(() {
        _confirming = false;
        _errorMessage = 'Error during confirmation: $e';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final items = (_verificationResult?['scannedItems'] as List?) ?? [];
    final discrepancies = (_verificationResult?['discrepancies'] as List?) ?? [];
    final status = _verificationResult?['status'] as String? ?? '';

    return Scaffold(
      appBar: AppBar(
        title: const Text('ASN Receiving & Verification'),
        backgroundColor: Colors.teal.shade800,
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16.0),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // Tracking Number Search / Barcode Scan Input
            Card(
              elevation: 2,
              child: Padding(
                padding: const EdgeInsets.all(16.0),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Scan or Enter Shipment ASN Tracking',
                      style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
                    ),
                    const SizedBox(height: 12),
                    Row(
                      children: [
                        Expanded(
                          child: TextField(
                            controller: _trackingController,
                            decoration: const InputDecoration(
                              labelText: 'Tracking Number',
                              hintText: 'e.g. TRK-2026-ASN-001',
                              border: OutlineInputBorder(),
                              prefixIcon: Icon(Icons.qr_code_scanner),
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        ElevatedButton.icon(
                          onPressed: _loading ? null : _verifyTracking,
                          icon: _loading
                              ? const SizedBox(
                                  width: 16,
                                  height: 16,
                                  child: CircularProgressIndicator(strokeWidth: 2),
                                )
                              : const Icon(Icons.search),
                          label: const Text('Verify'),
                          style: ElevatedButton.styleFrom(
                            backgroundColor: Colors.teal,
                            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
                          ),
                        ),
                      ],
                    ),
                    if (_lastScanSource != null) ...[
                      const SizedBox(height: 10),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                        decoration: BoxDecoration(
                          color: Colors.teal.shade50,
                          borderRadius: BorderRadius.circular(6),
                          border: Border.all(color: Colors.teal.shade200),
                        ),
                        child: Row(
                          children: [
                            Icon(Icons.sensors, size: 16, color: Colors.teal.shade800),
                            const SizedBox(width: 6),
                            Expanded(
                              child: Text(
                                'Scanned via ${_lastScanSource == ScannerSource.zebraDataWedge ? "Zebra DataWedge Laser" : _lastScanSource == ScannerSource.honeywellIntent ? "Honeywell Scanner" : "Camera"}${_lastParsedGs1?.gtin != null ? " • GTIN: ${_lastParsedGs1!.gtin}" : ""}${_lastParsedGs1?.batchNumber != null ? " • Batch: ${_lastParsedGs1!.batchNumber}" : ""}',
                                style: TextStyle(
                                  fontSize: 12,
                                  color: Colors.teal.shade900,
                                  fontWeight: FontWeight.w500,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ),

            if (_errorMessage != null) ...[
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: Colors.red.shade50,
                  border: Border.all(color: Colors.red.shade200),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Row(
                  children: [
                    Icon(Icons.error_outline, color: Colors.red.shade700),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        _errorMessage!,
                        style: TextStyle(color: Colors.red.shade800, fontSize: 13),
                      ),
                    ),
                  ],
                ),
              ),
            ],

            if (_successMessage != null) ...[
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: Colors.green.shade50,
                  border: Border.all(color: Colors.green.shade200),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Row(
                  children: [
                    Icon(Icons.check_circle_outline, color: Colors.green.shade700),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        _successMessage!,
                        style: TextStyle(color: Colors.green.shade800, fontSize: 13),
                      ),
                    ),
                  ],
                ),
              ),
            ],

            // Verification Result Card
            if (_verificationResult != null) ...[
              const SizedBox(height: 16),
              Card(
                elevation: 2,
                child: Padding(
                  padding: const EdgeInsets.all(16.0),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            'PO: ${_verificationResult!['purchaseOrderId'] ?? 'N/A'}',
                            style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 15),
                          ),
                          Chip(
                            label: Text(
                              status,
                              style: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold),
                            ),
                            backgroundColor: status == 'Confirmed'
                                ? Colors.green.shade100
                                : discrepancies.isNotEmpty
                                    ? Colors.amber.shade100
                                    : Colors.blue.shade100,
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Text('Supplier: ${_verificationResult!['supplierName'] ?? 'Unknown'}'),
                      Text('Facility: ${_verificationResult!['destinationFacilityId'] ?? 'Unknown'}'),
                      const Divider(height: 24),

                      // Discrepancy Warnings
                      if (discrepancies.isNotEmpty) ...[
                        Container(
                          padding: const EdgeInsets.all(10),
                          decoration: BoxDecoration(
                            color: Colors.amber.shade50,
                            border: Border.all(color: Colors.amber.shade300),
                            borderRadius: BorderRadius.circular(6),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  Icon(Icons.warning_amber_rounded, size: 18, color: Colors.amber.shade900),
                                  const SizedBox(width: 6),
                                  Text(
                                    '${discrepancies.length} Discrepancies Flagged',
                                    style: TextStyle(
                                      fontWeight: FontWeight.bold,
                                      color: Colors.amber.shade900,
                                      fontSize: 13,
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 4),
                              ...discrepancies.map((d) => Text(
                                    '• [${d['type']}] ${d['description']}',
                                    style: TextStyle(color: Colors.amber.shade900, fontSize: 12),
                                  )),
                            ],
                          ),
                        ),
                        const SizedBox(height: 12),
                      ],

                      const Text(
                        'Verified Items',
                        style: TextStyle(fontWeight: FontWeight.bold, fontSize: 14),
                      ),
                      const SizedBox(height: 8),
                      ...items.map((it) => ListTile(
                            dense: true,
                            contentPadding: EdgeInsets.zero,
                            title: Text('${it['medicineName'] ?? it['sku']} (Batch: ${it['batchNumber']})'),
                            subtitle: Text('Scanned: ${it['quantityScanned']} | Expected: ${it['expectedQuantity'] ?? '-'}'),
                            trailing: it['isExpired'] == true
                                ? const Icon(Icons.cancel, color: Colors.red)
                                : const Icon(Icons.check_circle, color: Colors.green),
                          )),

                      if (status != 'Confirmed') ...[
                        const Divider(height: 24),
                        TextField(
                          controller: _notesController,
                          decoration: const InputDecoration(
                            labelText: 'Receiving Notes',
                            border: OutlineInputBorder(),
                            hintText: 'Enter discrepancy explanation or delivery comments...',
                          ),
                          maxLines: 2,
                        ),
                        const SizedBox(height: 16),
                        SizedBox(
                          width: double.infinity,
                          child: ElevatedButton.icon(
                            onPressed: _confirming ? null : _confirmReceipt,
                            icon: _confirming
                                ? const SizedBox(
                                    width: 16,
                                    height: 16,
                                    child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2),
                                  )
                                : const Icon(Icons.check),
                            label: const Text('Confirm Physical Goods Receipt'),
                            style: ElevatedButton.styleFrom(
                              backgroundColor: Colors.teal.shade700,
                              padding: const EdgeInsets.symmetric(vertical: 14),
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

