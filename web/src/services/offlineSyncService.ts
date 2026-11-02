// Aserona Field Logistics - Offline-First Edge Resiliency & Idempotent Sync Store

export interface OfflineTransaction {
  id: string; // Idempotency key (UUIDv4)
  action: 'DISPENSE' | 'RECEIVE' | 'BARCODE_SCAN' | 'INVENTORY_ADJUST';
  payload: Record<string, unknown>;
  lamportClock: number;
  timestampUtc: string;
  synced: boolean;
  retryCount: number;
}

class OfflineSyncStore {
  private static instance: OfflineSyncStore;
  private currentLamportClock: number = 0;
  private memoryStore: OfflineTransaction[] = [];
  private listeners: Set<(count: number) => void> = new Set();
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
    payload: Record<string, unknown>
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

  private notifyListeners(): void {
    const count = this.getPendingCount();
    this.listeners.forEach((fn) => fn(count));
  }

  public markSynced(id: string): void {
    const txn = this.memoryStore.find((t) => t.id === id);
    if (txn) {
      txn.synced = true;
      this.notifyListeners();
    }
  }

  public clearSynced(): void {
    this.memoryStore = this.memoryStore.filter((t) => !t.synced);
    this.notifyListeners();
  }

  public resetForTesting(): void {
    this.memoryStore = [];
    this.currentLamportClock = 0;
    this.isDraining = false;
    this.notifyListeners();
  }

  public async drainQueue(
    customHandler?: (txn: OfflineTransaction) => Promise<boolean>
  ): Promise<{ succeeded: number; failed: number }> {
    if (this.isDraining) return { succeeded: 0, failed: 0 };
    this.isDraining = true;

    let succeeded = 0;
    let failed = 0;

    const pending = this.getPendingTransactions();
    for (const txn of pending) {
      try {
        if (customHandler) {
          const success = await customHandler(txn);
          if (success) {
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
    return { succeeded, failed };
  }
}

export const offlineSyncStore = OfflineSyncStore.getInstance();
