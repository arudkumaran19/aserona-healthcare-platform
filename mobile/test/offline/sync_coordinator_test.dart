import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import 'package:aserona_mobile/core/network/api_client.dart';
import 'package:aserona_mobile/core/offline/models/offline_operation.dart';
import 'package:aserona_mobile/core/offline/services/sync_coordinator.dart';
import 'package:aserona_mobile/core/offline/storage/offline_queue_storage.dart';

class MockHttpClientSuccess extends http.BaseClient {
  @override
  Future<http.StreamedResponse> send(http.BaseRequest request) async {
    return http.StreamedResponse(
      Stream.fromIterable([[]]),
      200,
    );
  }
}

class MockHttpClientConflict extends http.BaseClient {
  @override
  Future<http.StreamedResponse> send(http.BaseRequest request) async {
    return http.StreamedResponse(
      Stream.fromIterable(['{"message":"Concurrent modification on batch"}'.codeUnits]),
      409,
    );
  }
}

void main() {
  group('SyncCoordinator & Offline Queue Tests', () {
    late OfflineQueueStorage storage;

    setUp(() {
      SharedPreferences.setMockInitialValues({});
      storage = OfflineQueueStorage();
    });

    test('Enqueues operation with valid UUID and Idempotency key', () async {
      final coordinator = SyncCoordinator(
        storage,
        ApiClient(authToken: 'test-jwt-token', httpClient: MockHttpClientSuccess()),
      );

      final op = await coordinator.enqueueOperation(
        operationType: 'confirmAsnReceipt',
        endpoint: '/api/procurement/receiving/confirm',
        payload: {'trackingNumber': 'TRK-OFFLINE-01'},
        autoSync: false,
      );

      expect(op.operationId, isNotEmpty);
      expect(op.idempotencyKey.startsWith('IDEMP-'), isTrue);

      final queue = await storage.loadQueue();
      expect(queue.any((o) => o.operationId == op.operationId), isTrue);
    });

    test('Successful sync transitions status to synced and clears queue', () async {
      final coordinator = SyncCoordinator(
        storage,
        ApiClient(authToken: 'test-jwt-token', httpClient: MockHttpClientSuccess()),
      );

      await coordinator.enqueueOperation(
        operationType: 'recordTelemetry',
        endpoint: '/api/coldchain/observations',
        payload: {'recordedTemperature': 4.5},
        autoSync: false,
      );

      await coordinator.syncPendingOperations();

      final summary = await coordinator.getSummary();
      expect(summary.pendingCount, 0);
      expect(summary.conflictCount, 0);
    });

    test('HTTP 409 conflict marks operation as conflict without auto-deletion', () async {
      final coordinator = SyncCoordinator(
        storage,
        ApiClient(authToken: 'test-jwt-token', httpClient: MockHttpClientConflict()),
      );

      final op = await coordinator.enqueueOperation(
        operationType: 'stockAdjustment',
        endpoint: '/api/inventory/adjust',
        payload: {'batchNumber': 'LOT-STALE', 'delta': -10},
        autoSync: false,
      );

      await coordinator.syncPendingOperations();

      final queue = await storage.loadQueue();
      final conflictOp = queue.firstWhere((o) => o.operationId == op.operationId);

      expect(conflictOp.status, OfflineOperationStatus.conflict);
      expect(conflictOp.lastError, contains('Concurrent modification'));

      final summary = await coordinator.getSummary();
      expect(summary.conflictCount, 1);
    });
  });
}
