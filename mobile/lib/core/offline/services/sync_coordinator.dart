import 'dart:async';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';
import '../../network/api_client.dart';
import '../../network/api_exceptions.dart';
import '../models/offline_operation.dart';
import '../storage/offline_queue_storage.dart';

final syncCoordinatorProvider = Provider<SyncCoordinator>((ref) {
  final coordinator = SyncCoordinator();
  ref.onDispose(() => coordinator.dispose());
  return coordinator;
});

class SyncSummary {
  final int pendingCount;
  final int conflictCount;
  final bool isSyncing;
  final String? lastMessage;

  const SyncSummary({
    this.pendingCount = 0,
    this.conflictCount = 0,
    this.isSyncing = false,
    this.lastMessage,
  });

  bool get hasWork => pendingCount > 0 || conflictCount > 0;
}

class SyncCoordinator {
  static final SyncCoordinator _instance = SyncCoordinator._internal();
  factory SyncCoordinator([OfflineQueueStorage? storage, ApiClient? apiClient]) {
    if (storage != null || apiClient != null) {
      return SyncCoordinator._internal(storage: storage, apiClient: apiClient);
    }
    return _instance;
  }

  SyncCoordinator._internal({OfflineQueueStorage? storage, ApiClient? apiClient})
      : _storage = storage ?? OfflineQueueStorage(),
        _apiClient = apiClient ?? ApiClient();

  final OfflineQueueStorage _storage;
  final ApiClient _apiClient;
  final _uuid = const Uuid();

  final StreamController<SyncSummary> _summaryController =
      StreamController<SyncSummary>.broadcast();
  bool _isSyncing = false;

  Stream<SyncSummary> get summaryStream => _summaryController.stream;

  Future<OfflineOperation> enqueueOperation({
    required String operationType,
    required String endpoint,
    String httpMethod = 'POST',
    required Map<String, dynamic> payload,
    bool autoSync = true,
  }) async {
    final opId = _uuid.v4();
    final operation = OfflineOperation(
      operationId: opId,
      operationType: operationType,
      endpoint: endpoint,
      httpMethod: httpMethod,
      payload: payload,
      createdAt: DateTime.now().toUtc(),
      idempotencyKey: 'IDEMP-$opId',
    );

    await _storage.enqueue(operation);
    await _notifySummary();

    if (autoSync) {
      syncPendingOperations();
    }
    return operation;
  }

  Future<void> syncPendingOperations() async {
    if (_isSyncing) return;
    _isSyncing = true;
    await _notifySummary();

    try {
      final queue = await _storage.loadQueue();
      final pendingOps = queue
          .where((op) =>
              op.status == OfflineOperationStatus.pending ||
              op.status == OfflineOperationStatus.failed)
          .toList();

      for (final op in pendingOps) {
        await _syncSingleOperation(op);
      }

      await _storage.clearCompleted();
    } finally {
      _isSyncing = false;
      await _notifySummary();
    }
  }

  Future<void> _syncSingleOperation(OfflineOperation op) async {
    await _storage.update(op.copyWith(status: OfflineOperationStatus.syncing));

    try {
      // Attach Idempotency header in request
      final headers = {
        'X-Idempotency-Key': op.idempotencyKey,
        'Content-Type': 'application/json',
      };

      await _apiClient.post(
        op.endpoint,
        body: op.payload,
        extraHeaders: headers,
      );

      await _storage.update(op.copyWith(
        status: OfflineOperationStatus.synced,
        lastError: null,
      ));
    } on ApiException catch (apiEx) {
      if (apiEx.statusCode == 409) {
        // Concurrency Conflict: stale inventory or concurrent modification
        await _storage.update(op.copyWith(
          status: OfflineOperationStatus.conflict,
          lastError: apiEx.message,
        ));
      } else {
        // Recoverable error (5xx, temporary rejection)
        await _storage.update(op.copyWith(
          status: OfflineOperationStatus.failed,
          retryCount: op.retryCount + 1,
          lastError: 'HTTP ${apiEx.statusCode}: ${apiEx.message}',
        ));
      }
    } catch (e) {
      // Network disconnect or timeout: leave as pending with backoff
      await _storage.update(op.copyWith(
        status: OfflineOperationStatus.pending,
        retryCount: op.retryCount + 1,
        lastError: e.toString(),
      ));
    }
  }

  Future<void> _notifySummary() async {
    final queue = await _storage.loadQueue();
    final pending = queue
        .where((o) =>
            o.status == OfflineOperationStatus.pending ||
            o.status == OfflineOperationStatus.syncing ||
            o.status == OfflineOperationStatus.failed)
        .length;
    final conflicts = queue
        .where((o) => o.status == OfflineOperationStatus.conflict)
        .length;

    if (!_summaryController.isClosed) {
      _summaryController.add(SyncSummary(
        pendingCount: pending,
        conflictCount: conflicts,
        isSyncing: _isSyncing,
      ));
    }
  }

  Future<SyncSummary> getSummary() async {
    final queue = await _storage.loadQueue();
    final pending = queue
        .where((o) =>
            o.status == OfflineOperationStatus.pending ||
            o.status == OfflineOperationStatus.syncing ||
            o.status == OfflineOperationStatus.failed)
        .length;
    final conflicts = queue
        .where((o) => o.status == OfflineOperationStatus.conflict)
        .length;

    return SyncSummary(
      pendingCount: pending,
      conflictCount: conflicts,
      isSyncing: _isSyncing,
    );
  }

  Future<void> dispose() async {
    await _summaryController.close();
  }
}
