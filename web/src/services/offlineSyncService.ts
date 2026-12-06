// Aserona Field Logistics - Offline-First Edge Resiliency, Optimistic Concurrency & Idempotent Sync Store (REC-HIGH-03)

export interface OfflineTransaction {
  id: string; // Idempotency key (UUIDv4)
  action: 'DISPENSE' | 'RECEIVE' | 'BARCODE_SCAN' | 'INVENTORY_ADJUST';
  payload: Record<string, unknown>;
  lamportClock: number;
  timestampUtc: string;
  synced: boolean;
  retryCount: number;
  expectedRowVersion?: number | string; // Optimistic Concurrency Token (REC-HIGH-03)
  versionToken?: string;
}

export interface OfflineConflictRecord {
  id: string; // Unique conflict identifier
  transactionId: string;
  action: OfflineTransaction['action'];
  clientPayload: Record<string, unknown>;
  clientVersion?: number | string;
  serverVersion?: number | string;
  serverPayload?: Record<string, unknown>;
  detectedAtUtc: string;
  status: 'UNRESOLVED' | 'RESOLVED';
  resolutionStrategy?: 'CLIENT_WINS' | 'SERVER_WINS' | 'MANUAL_MERGE';
  resolvedPayload?: Record<string, unknown>;
}

export type SyncHandlerResult =
  | boolean
  | {
      success: boolean;
      conflict?: boolean;
      serverVersion?: number | string;
      serverPayload?: Record<string, unknown>;
      errorMessage?: string;
    };

class OfflineSyncStore {
  private static instance: OfflineSyncStore;
  private currentLamportClock: number = 0;
  private memoryStore: OfflineTransaction[] = [];
  private conflicts: OfflineConflictRecord[] = [];
  private listeners: Set<(count: number) => void> = new Set();
  private conflictListeners: Set<(conflicts: OfflineConflictRecord[]) => void> = new Set();
  private isDraining: boolean = false;

  private constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        void this.drainQueue();
      });
    }
  }

  public static getInstance(): OfflineSyncStore {
    if (!OfflineSyncStore.instance) {
      OfflineSyncStore.instance = new OfflineSyncStore();
    }
    return OfflineSyncStore.instance;
  }

  public getLamportClock(): number {
    return this.currentLamportClock;
  }

  public advanceLamportClock(receivedClock?: number): number {
    this.currentLamportClock = Math.max(this.currentLamportClock, receivedClock ?? 0) + 1;
    return this.currentLamportClock;
  }

  public generateIdempotencyKey(): string {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return 'txn-' + Math.random().toString(36).substring(2, 15) + '-' + Date.now().toString(36);
  }

  public queueTransaction(
    action: OfflineTransaction['action'],
    payload: Record<string, unknown>,
    expectedRowVersion?: number | string
  ): OfflineTransaction {
    const clock = this.advanceLamportClock();
    const txn: OfflineTransaction = {
      id: this.generateIdempotencyKey(),
      action,
      payload,
      lamportClock: clock,
      timestampUtc: new Date().toISOString(),
      synced: false,
      retryCount: 0,
      expectedRowVersion,
      versionToken: expectedRowVersion !== undefined ? `v-${expectedRowVersion}` : undefined,
    };

    this.memoryStore.push(txn);
    this.notifyListeners();
    return txn;
  }

  public getPendingTransactions(): OfflineTransaction[] {
    return this.memoryStore.filter((t) => !t.synced);
  }

  public getPendingCount(): number {
    return this.getPendingTransactions().length;
  }

  public subscribe(callback: (count: number) => void): () => void {
    this.listeners.add(callback);
    callback(this.getPendingCount());
    return () => {
      this.listeners.delete(callback);
    };
  }

  public subscribeConflicts(callback: (conflicts: OfflineConflictRecord[]) => void): () => void {
    this.conflictListeners.add(callback);
    callback(this.getUnresolvedConflicts());
    return () => {
      this.conflictListeners.delete(callback);
    };
  }

  private notifyListeners(): void {
    const count = this.getPendingCount();
    this.listeners.forEach((fn) => fn(count));
  }

  private notifyConflictListeners(): void {
    const unresolved = this.getUnresolvedConflicts();
    this.conflictListeners.forEach((fn) => fn(unresolved));
  }

  public markSynced(id: string): void {
    const txn = this.memoryStore.find((t) => t.id === id);
    if (txn) {
      txn.synced = true;
      this.notifyListeners();
    }
  }

  public recordConflict(
    conflict: Omit<OfflineConflictRecord, 'id' | 'detectedAtUtc' | 'status'>
  ): OfflineConflictRecord {
    const record: OfflineConflictRecord = {
      id: `cnf-${this.generateIdempotencyKey()}`,
      detectedAtUtc: new Date().toISOString(),
      status: 'UNRESOLVED',
      ...conflict,
    };
    this.conflicts.push(record);
    this.notifyConflictListeners();
    return record;
  }

  public getUnresolvedConflicts(): OfflineConflictRecord[] {
    return this.conflicts.filter((c) => c.status === 'UNRESOLVED');
  }

  public resolveConflict(
    conflictId: string,
    strategy: OfflineConflictRecord['resolutionStrategy'],
    customMergedPayload?: Record<string, unknown>
  ): boolean {
    const conflict = this.conflicts.find((c) => c.id === conflictId);
    if (!conflict) return false;

    conflict.status = 'RESOLVED';
    conflict.resolutionStrategy = strategy;

    if (strategy === 'CLIENT_WINS') {
      conflict.resolvedPayload = conflict.clientPayload;
    } else if (strategy === 'SERVER_WINS') {
      conflict.resolvedPayload = conflict.serverPayload ?? {};
    } else if (strategy === 'MANUAL_MERGE') {
      conflict.resolvedPayload = customMergedPayload ?? {
        ...conflict.serverPayload,
        ...conflict.clientPayload,
      };
    }

    // Mark corresponding offline transaction as synced once conflict is adjudicated
    this.markSynced(conflict.transactionId);
    this.notifyConflictListeners();
    return true;
  }

  public clearSynced(): void {
    this.memoryStore = this.memoryStore.filter((t) => !t.synced);
    this.notifyListeners();
  }

  public resetForTesting(): void {
    this.memoryStore = [];
    this.conflicts = [];
    this.currentLamportClock = 0;
    this.isDraining = false;
    this.notifyListeners();
    this.notifyConflictListeners();
  }

  public async drainQueue(
    customHandler?: (txn: OfflineTransaction) => Promise<SyncHandlerResult>
  ): Promise<{ succeeded: number; failed: number; conflicts: number }> {
    if (this.isDraining) return { succeeded: 0, failed: 0, conflicts: 0 };
    this.isDraining = true;

    let succeeded = 0;
    let failed = 0;
    let conflictCount = 0;

    const pending = this.getPendingTransactions();
    for (const txn of pending) {
      try {
        if (customHandler) {
          const res = await customHandler(txn);

          if (typeof res === 'object' && res.conflict) {
            // Optimistic concurrency collision detected on server
            this.recordConflict({
              transactionId: txn.id,
              action: txn.action,
              clientPayload: txn.payload,
              clientVersion: txn.expectedRowVersion,
              serverVersion: res.serverVersion,
              serverPayload: res.serverPayload,
            });
            conflictCount++;
            failed++;
          } else if (res === true || (typeof res === 'object' && res.success)) {
            this.markSynced(txn.id);
            succeeded++;
          } else {
            txn.retryCount++;
            failed++;
          }
        } else {
          // Default sync simulation
          this.markSynced(txn.id);
          succeeded++;
        }
      } catch {
        txn.retryCount++;
        failed++;
      }
    }

    this.isDraining = false;
    return { succeeded, failed, conflicts: conflictCount };
  }
}

export const offlineSyncStore = OfflineSyncStore.getInstance();
