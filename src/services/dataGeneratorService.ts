import { Transaction } from '../types';
import { transactionManager } from './transactionManager';

interface GeneratorConfig {
  count: number;
  startDate?: string;
  endDate?: string;
  incomeRatio?: number;
}

interface GeneratorProgress {
  generated: number;
  total: number;
  batch: number;
  totalBatches: number;
}

interface GenerationStats {
  totalGenerated: number;
  totalInserted: number;
  generationTime: number;
  insertionTime: number;
  totalTime: number;
  transactionsPerSecond: number;
}

type ProgressCallback = (progress: GeneratorProgress) => void;
type DataCallback = (data: Array<Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>>) => void;
type CompleteCallback = (stats: GenerationStats) => void;
type ErrorCallback = (error: string) => void;

interface WorkerMessage {
  type: 'generate' | 'cancel';
  config?: GeneratorConfig;
}

interface WorkerResponse {
  type: 'progress' | 'data' | 'complete' | 'error';
  progress?: GeneratorProgress;
  data?: Array<Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>>;
  totalGenerated?: number;
  error?: string;
}

class DataGeneratorService {
  private worker: Worker | null = null;
  private isGenerating: boolean = false;
  private onProgress?: ProgressCallback;
  private onData?: DataCallback;
  private onComplete?: CompleteCallback;
  private onError?: ErrorCallback;

  private startTime: number = 0;
  private generationEndTime: number = 0;
  private totalInserted: number = 0;

  private initWorker(): void {
    if (this.worker) return;

    try {
      this.worker = new Worker(new URL('../workers/dataGenerator.worker.ts', import.meta.url), {
        type: 'module'
      });

      this.worker.onmessage = async (e: MessageEvent<WorkerResponse>) => {
        const { type, progress, data, totalGenerated, error } = e.data;

        switch (type) {
          case 'progress':
            if (progress && this.onProgress) {
              this.onProgress(progress);
            }
            break;

          case 'data':
            if (data) {
              if (this.onData) {
                this.onData(data);
              }
              try {
                const result = await transactionManager.bulkInsertTransactions(data);
                this.totalInserted += result.insertedCount;
              } catch (err) {
                console.error('Error inserting batch:', err);
              }
            }
            break;

          case 'complete':
            this.generationEndTime = performance.now();
            this.isGenerating = false;
            
            const endTime = performance.now();
            const stats: GenerationStats = {
              totalGenerated: totalGenerated || 0,
              totalInserted: this.totalInserted,
              generationTime: this.generationEndTime - this.startTime,
              insertionTime: endTime - this.generationEndTime,
              totalTime: endTime - this.startTime,
              transactionsPerSecond: Math.round(
                (this.totalInserted / (endTime - this.startTime)) * 1000
              )
            };

            if (this.onComplete) {
              this.onComplete(stats);
            }
            this.terminate();
            break;

          case 'error':
            this.isGenerating = false;
            if (this.onError && error) {
              this.onError(error);
            }
            this.terminate();
            break;
        }
      };

      this.worker.onerror = (error) => {
        console.error('Worker error:', error);
        this.isGenerating = false;
        if (this.onError) {
          this.onError('Worker error occurred');
        }
        this.terminate();
      };
    } catch (error) {
      console.error('Failed to initialize worker:', error);
      throw error;
    }
  }

  async generate(
    config: GeneratorConfig,
    callbacks?: {
      onProgress?: ProgressCallback;
      onData?: DataCallback;
      onComplete?: CompleteCallback;
      onError?: ErrorCallback;
    }
  ): Promise<GenerationStats> {
    if (this.isGenerating) {
      throw new Error('Generation already in progress');
    }

    this.isGenerating = true;
    this.onProgress = callbacks?.onProgress;
    this.onData = callbacks?.onData;
    this.onComplete = callbacks?.onComplete;
    this.onError = callbacks?.onError;
    this.totalInserted = 0;
    this.startTime = performance.now();

    this.initWorker();

    return new Promise((resolve, reject) => {
      const originalOnComplete = this.onComplete;
      const originalOnError = this.onError;

      this.onComplete = (stats) => {
        if (originalOnComplete) {
          originalOnComplete(stats);
        }
        resolve(stats);
      };

      this.onError = (error) => {
        if (originalOnError) {
          originalOnError(error);
        }
        reject(new Error(error));
      };

      if (!this.worker) {
        this.onError?.('Worker not initialized');
        return;
      }

      this.worker.postMessage({
        type: 'generate',
        config
      } as WorkerMessage);
    });
  }

  cancel(): void {
    if (this.worker && this.isGenerating) {
      this.worker.postMessage({
        type: 'cancel'
      } as WorkerMessage);
    }
  }

  terminate(): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.isGenerating = false;
  }

  isGeneratingData(): boolean {
    return this.isGenerating;
  }
}

export const dataGeneratorService = new DataGeneratorService();

export default dataGeneratorService;
