import { getDB } from './database';
import { Transaction, AuditLog } from '../types';

type TransactionMode = 'readonly' | 'readwrite';
type StoreName = 'transactions' | 'accounts' | 'categories' | 'auditLogs';

interface QueuedTransaction {
  id: string;
  storeNames: StoreName[];
  mode: TransactionMode;
  operations: Array<{
    type: 'add' | 'put' | 'delete' | 'clear';
    storeName: StoreName;
    value?: any;
    key?: any;
  }>;
  resolve: (value: any) => void;
  reject: (reason: any) => void;
  createdAt: number;
}

interface TransactionStats {
  totalQueued: number;
  totalCompleted: number;
  totalFailed: number;
  averageDuration: number;
  lastTransactionTime: number;
}

class TransactionManager {
  private queue: QueuedTransaction[] = [];
  private isProcessing: boolean = false;
  private stats: TransactionStats = {
    totalQueued: 0,
    totalCompleted: 0,
    totalFailed: 0,
    averageDuration: 0,
    lastTransactionTime: 0
  };
  private transactionTimes: number[] = [];

  private generateId(): string {
    return `tx_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private async processQueue(): Promise<void> {
    if (this.isProcessing || this.queue.length === 0) return;

    this.isProcessing = true;

    while (this.queue.length > 0) {
      const queuedTx = this.queue.shift()!;
      const startTime = performance.now();

      try {
        const db = await getDB();
        const tx = db.transaction(queuedTx.storeNames, queuedTx.mode);

        for (const op of queuedTx.operations) {
          const store = tx.objectStore(op.storeName) as any;
          
          switch (op.type) {
            case 'add':
              await store.add(op.value);
              break;
            case 'put':
              await store.put(op.value);
              break;
            case 'delete':
              await store.delete(op.key);
              break;
            case 'clear':
              await store.clear();
              break;
          }
        }

        await tx.done;

        const duration = performance.now() - startTime;
        this.updateStats(true, duration);
        queuedTx.resolve({ success: true, duration });

      } catch (error) {
        const duration = performance.now() - startTime;
        this.updateStats(false, duration);
        queuedTx.reject(error);
      }
    }

    this.isProcessing = false;
  }

  private updateStats(success: boolean, duration: number): void {
    if (success) {
      this.stats.totalCompleted++;
    } else {
      this.stats.totalFailed++;
    }

    this.transactionTimes.push(duration);
    if (this.transactionTimes.length > 100) {
      this.transactionTimes.shift();
    }

    this.stats.averageDuration = this.transactionTimes.reduce((a, b) => a + b, 0) / this.transactionTimes.length;
    this.stats.lastTransactionTime = duration;
  }

  async execute<T>(
    storeNames: StoreName[],
    mode: TransactionMode,
    operations: QueuedTransaction['operations']
  ): Promise<{ success: boolean; duration: number; result?: T }> {
    return new Promise((resolve, reject) => {
      const queuedTx: QueuedTransaction = {
        id: this.generateId(),
        storeNames,
        mode,
        operations,
        resolve,
        reject,
        createdAt: Date.now()
      };

      this.queue.push(queuedTx);
      this.stats.totalQueued++;

      setTimeout(() => this.processQueue(), 0);
    });
  }

  async atomicTransactionWithAudit(
    mainOperations: QueuedTransaction['operations'],
    auditLog: Omit<AuditLog, 'id' | 'timestamp'>
  ): Promise<{ success: boolean; duration: number }> {
    const now = Date.now();
    const auditEntry: AuditLog = {
      ...auditLog,
      id: `audit_${now}_${Math.random().toString(36).substr(2, 9)}`,
      timestamp: now
    };

    const allOperations = [
      ...mainOperations,
      {
        type: 'add' as const,
        storeName: 'auditLogs' as StoreName,
        value: auditEntry
      }
    ];

    const storeNames = new Set([
      ...mainOperations.map(op => op.storeName),
      'auditLogs' as StoreName
    ]);

    return this.execute(Array.from(storeNames), 'readwrite', allOperations);
  }

  async bulkInsertTransactions(
    transactions: Array<Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>>
  ): Promise<{ success: boolean; duration: number; insertedCount: number }> {
    const now = Date.now();
    const newTransactions: Transaction[] = transactions.map((txn, index) => ({
      ...txn,
      id: `txn_${now}_${index}_${Math.random().toString(36).substr(2, 6)}`,
      createdAt: now,
      updatedAt: now
    }));

    const operations: QueuedTransaction['operations'] = newTransactions.map(txn => ({
      type: 'add' as const,
      storeName: 'transactions' as StoreName,
      value: txn
    }));

    const result = await this.atomicTransactionWithAudit(
      operations,
      {
        action: 'import',
        entityType: 'transaction',
        entityId: 'bulk',
        details: `批量导入 ${transactions.length} 条交易`,
        user: 'current_user'
      }
    );

    return {
      ...result,
      insertedCount: transactions.length
    };
  }

  getStats(): TransactionStats {
    return { ...this.stats };
  }

  getQueueLength(): number {
    return this.queue.length;
  }

  clearQueue(): void {
    this.queue = [];
  }
}

export const transactionManager = new TransactionManager();

export default transactionManager;
