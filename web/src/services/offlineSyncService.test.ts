import { describe, it, expect, beforeEach } from 'vitest';
import { offlineSyncStore, type OfflineTransaction } from './offlineSyncService';

describe('offlineSyncService', () => {
  beforeEach(() => {
    offlineSyncStore.resetForTesting();
  });

  it('queues offline transactions with incrementing Lamport clock and idempotency keys', () => {
    const txn1 = offlineSyncStore.queueTransaction('DISPENSE', { medicineId: 'med-1', quantity: 20 });
    const txn2 = offlineSyncStore.queueTransaction('BARCODE_SCAN', { barcode: '010036141410002717261102' });

    expect(txn1.id).toBeDefined();
    expect(txn2.id).toBeDefined();
    expect(txn1.id).not.toBe(txn2.id);
    expect(txn2.lamportClock).toBeGreaterThan(txn1.lamportClock);
    expect(offlineSyncStore.getPendingCount()).toBeGreaterThanOrEqual(2);
  });

  it('records expectedRowVersion optimistic concurrency token on queued transaction (REC-HIGH-03)', () => {
    const txn = offlineSyncStore.queueTransaction(
      'INVENTORY_ADJUST',
      { batchId: 'BATCH-401', delta: -10 },
      104
    );

    expect(txn.expectedRowVersion).toBe(104);
    expect(txn.versionToken).toBe('v-104');
  });

  it('advances Lamport clock monotonically on external message sync', () => {
    const current = offlineSyncStore.getLamportClock();
    const updated = offlineSyncStore.advanceLamportClock(current + 10);
    expect(updated).toBe(current + 11);
  });

  it('notifies listeners when queue changes', () => {
    let capturedCount = -1;
    const unsubscribe = offlineSyncStore.subscribe((count) => {
      capturedCount = count;
    });

    const txn = offlineSyncStore.queueTransaction('INVENTORY_ADJUST', { lot: 'LOT-99', delta: -5 });
    expect(capturedCount).toBe(offlineSyncStore.getPendingCount());

    offlineSyncStore.markSynced(txn.id);
    expect(capturedCount).toBe(offlineSyncStore.getPendingCount());

    unsubscribe();
  });

  it('detects concurrency collision and logs conflict record during queue drain (REC-HIGH-03)', async () => {
    const txn = offlineSyncStore.queueTransaction(
      'DISPENSE',
      { batchId: 'BATCH-202', quantity: 15 },
      3
    );

    const result = await offlineSyncStore.drainQueue(async (t) => {
      if (t.id === txn.id) {
        return {
          success: false,
          conflict: true,
          serverVersion: 4,
          serverPayload: { batchId: 'BATCH-202', quantity: 5, currentStock: 5 },
          errorMessage: 'Concurrency collision: RowVersion mismatch (client: 3, server: 4)',
        };
      }
      return true;
    });

    expect(result.conflicts).toBe(1);
    expect(result.failed).toBe(1);

    const unresolved = offlineSyncStore.getUnresolvedConflicts();
    expect(unresolved.length).toBe(1);
    expect(unresolved[0].clientVersion).toBe(3);
    expect(unresolved[0].serverVersion).toBe(4);

    // Resolve conflict via MANUAL_MERGE
    const resolved = offlineSyncStore.resolveConflict(unresolved[0].id, 'MANUAL_MERGE', {
      batchId: 'BATCH-202',
      quantity: 5, // Capped to available stock
    });

    expect(resolved).toBe(true);
    expect(offlineSyncStore.getUnresolvedConflicts().length).toBe(0);
    expect(offlineSyncStore.getPendingCount()).toBe(0);
  });

  it('drains pending queue and marks items synced upon successful sync handler', async () => {
    const txn = offlineSyncStore.queueTransaction('RECEIVE', { poId: 'PO-2026-001', qty: 100 });

    const result = await offlineSyncStore.drainQueue(async (t: OfflineTransaction) => {
      return t.id === txn.id;
    });

    expect(result.succeeded).toBeGreaterThanOrEqual(1);
    expect(result.failed).toBe(0);
  });
});
