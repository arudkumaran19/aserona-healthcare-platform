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

  it('drains pending queue and marks items synced upon successful sync handler', async () => {
    const txn = offlineSyncStore.queueTransaction('RECEIVE', { poId: 'PO-2026-001', qty: 100 });

    const result = await offlineSyncStore.drainQueue(async (t: OfflineTransaction) => {
      return t.id === txn.id;
    });

    expect(result.succeeded).toBeGreaterThanOrEqual(1);
    expect(result.failed).toBe(0);
  });
});
