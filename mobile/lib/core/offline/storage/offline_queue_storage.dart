import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';
import '../models/offline_operation.dart';

class OfflineQueueStorage {
  static const String _storageKey = 'aserona_offline_operations_queue_v1';
  final SharedPreferences? _prefsInstance;

  OfflineQueueStorage([this._prefsInstance]);

  Future<SharedPreferences> _getPrefs() async {
    return _prefsInstance ?? await SharedPreferences.getInstance();
  }

  Future<List<OfflineOperation>> loadQueue() async {
    final prefs = await _getPrefs();
    final rawList = prefs.getStringList(_storageKey) ?? [];
    final operations = <OfflineOperation>[];

    for (final jsonStr in rawList) {
      try {
        final map = jsonDecode(jsonStr) as Map<String, dynamic>;
        operations.add(OfflineOperation.fromMap(map));
      } catch (_) {
        // Skip corrupted entries safely
      }
    }
    return operations;
  }

  Future<void> saveQueue(List<OfflineOperation> operations) async {
    final prefs = await _getPrefs();
    final rawList = operations.map((op) => jsonEncode(op.toMap())).toList();
    await prefs.setStringList(_storageKey, rawList);
  }

  Future<void> enqueue(OfflineOperation operation) async {
    final current = await loadQueue();
    current.add(operation);
    await saveQueue(current);
  }

  Future<void> update(OfflineOperation updatedOp) async {
    final current = await loadQueue();
    final idx = current.indexWhere((op) => op.operationId == updatedOp.operationId);
    if (idx != -1) {
      current[idx] = updatedOp;
      await saveQueue(current);
    }
  }

  Future<void> clearCompleted() async {
    final current = await loadQueue();
    final pendingOrFailed = current.where((op) => op.status != OfflineOperationStatus.synced).toList();
    await saveQueue(pendingOrFailed);
  }

  Future<void> clearAll() async {
    final prefs = await _getPrefs();
    await prefs.remove(_storageKey);
  }
}

