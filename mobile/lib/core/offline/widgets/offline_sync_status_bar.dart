import 'package:flutter/material.dart';
import '../services/sync_coordinator.dart';

class OfflineSyncStatusBar extends StatefulWidget {
  const OfflineSyncStatusBar({super.key});

  @override
  State<OfflineSyncStatusBar> createState() => _OfflineSyncStatusBarState();
}

class _OfflineSyncStatusBarState extends State<OfflineSyncStatusBar> {
  final SyncCoordinator _coordinator = SyncCoordinator();
  SyncSummary _summary = const SyncSummary();

  @override
  void initState() {
    super.initState();
    _loadInitialSummary();
    _coordinator.summaryStream.listen((summary) {
      if (mounted) setState(() => _summary = summary);
    });
  }

  Future<void> _loadInitialSummary() async {
    final s = await _coordinator.getSummary();
    if (mounted) setState(() => _summary = s);
  }

  @override
  Widget build(BuildContext context) {
    if (!_summary.hasWork && !_summary.isSyncing) {
      return const SizedBox.shrink();
    }

    final hasConflict = _summary.conflictCount > 0;
    final isSyncing = _summary.isSyncing;

    final bgColor = hasConflict
        ? Colors.red.shade100
        : isSyncing
            ? Colors.blue.shade100
            : Colors.amber.shade100;

    final textColor = hasConflict
        ? Colors.red.shade900
        : isSyncing
            ? Colors.blue.shade900
            : Colors.amber.shade900;

    final icon = hasConflict
        ? Icons.warning_amber_rounded
        : isSyncing
            ? Icons.sync
            : Icons.cloud_off_rounded;

    final label = hasConflict
        ? '${_summary.conflictCount} sync conflict(s) require review'
        : isSyncing
            ? 'Synchronizing ${_summary.pendingCount} offline operations…'
            : '${_summary.pendingCount} operations cached offline (Auto-syncing)';

    return Container(
      width: double.infinity,
      color: bgColor,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(icon, size: 16, color: textColor),
          const SizedBox(width: 8),
          Text(
            label,
            style: TextStyle(
              color: textColor,
              fontSize: 12,
              fontWeight: FontWeight.w600,
            ),
          ),
          if (!isSyncing && _summary.pendingCount > 0) ...[
            const SizedBox(width: 8),
            InkWell(
              onTap: () => _coordinator.syncPendingOperations(),
              child: Text(
                'Sync now',
                style: TextStyle(
                  color: textColor,
                  fontSize: 12,
                  fontWeight: FontWeight.bold,
                  decoration: TextDecoration.underline,
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

