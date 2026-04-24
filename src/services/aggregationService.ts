import { Transaction, AggregationConfig, AggregationResult, DashboardStats } from '../types';

interface WorkerMessage {
  type: 'aggregate' | 'dashboardStats';
  transactions?: Transaction[];
  config?: AggregationConfig;
}

interface WorkerResponse {
  type: 'aggregateResult' | 'dashboardStatsResult' | 'error';
  result?: AggregationResult | DashboardStats;
  error?: string;
}

class AggregationService {
  private worker: Worker | null = null;
  private pendingRequests: Map<string, { resolve: (value: any) => void; reject: (reason: any) => void }> = new Map();
  private requestId: number = 0;

  private initWorker(): void {
    if (this.worker) return;

    try {
      this.worker = new Worker(new URL('../workers/aggregation.worker.ts', import.meta.url), {
        type: 'module'
      });

      this.worker.onmessage = (e: MessageEvent<WorkerResponse & { requestId?: string }>) => {
        const { requestId, type, result, error } = e.data;
        
        if (!requestId) return;
        
        const request = this.pendingRequests.get(requestId);
        if (!request) return;

        if (type === 'error') {
          request.reject(new Error(error || 'Unknown error'));
        } else {
          request.resolve(result);
        }

        this.pendingRequests.delete(requestId);
      };

      this.worker.onerror = (error) => {
        console.error('Worker error:', error);
        this.terminate();
      };
    } catch (error) {
      console.error('Failed to initialize worker:', error);
      throw error;
    }
  }

  private sendMessage<T>(message: WorkerMessage): Promise<T> {
    this.initWorker();

    return new Promise((resolve, reject) => {
      if (!this.worker) {
        reject(new Error('Worker not initialized'));
        return;
      }

      const requestId = `req_${++this.requestId}_${Date.now()}`;
      this.pendingRequests.set(requestId, { resolve, reject });

      this.worker.postMessage({
        ...message,
        requestId
      });

      const timeout = setTimeout(() => {
        if (this.pendingRequests.has(requestId)) {
          this.pendingRequests.delete(requestId);
          reject(new Error('Worker request timeout'));
        }
      }, 30000);

      const originalResolve = resolve;
      resolve = (value) => {
        clearTimeout(timeout);
        originalResolve(value);
      };
    });
  }

  async aggregate(
    transactions: Transaction[],
    config?: AggregationConfig
  ): Promise<AggregationResult> {
    return this.sendMessage<AggregationResult>({
      type: 'aggregate',
      transactions,
      config
    });
  }

  async getDashboardStats(transactions: Transaction[]): Promise<DashboardStats> {
    return this.sendMessage<DashboardStats>({
      type: 'dashboardStats',
      transactions
    });
  }

  terminate(): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.pendingRequests.clear();
  }
}

export const aggregationService = new AggregationService();

export default aggregationService;
