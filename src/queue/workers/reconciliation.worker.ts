import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Worker } from 'bullmq';
import type { Job } from 'bullmq';
import { QUEUE_NAMES, RECONCILIATION_JOB_NAMES } from '../queue.constants';
import { TransactionsService } from '../../payments/transactions/transactions.service';
import { DlqService } from '../dlq.service';
import type { RedisConfig } from '../../config/redis.config';
import type { ReconciliationJobPayload } from '../producers/reconciliation-queue.producer';

// Registered in PaymentsModule (not QueueModule) to avoid circular dependency.
// Phase 14 foundation: checks local DB state only — no external provider calls.
@Injectable()
export class ReconciliationWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ReconciliationWorker.name);
  private worker: Worker | null = null;

  constructor(
    private readonly configService: ConfigService,
    private readonly transactionsService: TransactionsService,
    private readonly dlqService: DlqService,
  ) {}

  onModuleInit(): void {
    try {
      const cfg = this.configService.get<RedisConfig>('redis')!;
      this.worker = new Worker(
        QUEUE_NAMES.RECONCILIATION,
        (job: Job) => this.processJob(job),
        {
          connection: {
            host: cfg.host,
            port: cfg.port,
            ...(cfg.password ? { password: cfg.password } : {}),
            db: cfg.db,
            ...(cfg.tls ? { tls: {} } : {}),
            lazyConnect: true,
            enableReadyCheck: false,
            maxRetriesPerRequest: null,
          },
          concurrency: 1,
        },
      );

      this.worker.on('completed', (job: Job) => {
        this.logger.log(`Reconciliation job completed: jobId=${job.id}`);
      });

      this.worker.on('failed', (job: Job | undefined, err: Error) => {
        this.logger.error(
          `Reconciliation job failed: jobId=${job?.id} err=${err.message}`,
        );

        if (!job) return;
        const maxAttempts = (job.opts as any)?.attempts ?? 1;
        if (job.attemptsMade >= maxAttempts) {
          this.dlqService
            .captureFailedJob({
              originalQueueName: 'reconciliation',
              originalJobId: String(job.id ?? ''),
              originalJobName: job.name,
              originalJobData: (job.data ?? {}) as Record<string, unknown>,
              failedReason: err.message,
              stacktrace: Array.isArray((job as any).stacktrace)
                ? (job as any).stacktrace
                : [err.stack ?? err.message],
              attemptsMade: job.attemptsMade,
              maxAttempts,
              failedAt: new Date().toISOString(),
            })
            .catch((dlqErr: unknown) => {
              this.logger.error(
                `[DLQ] Failed to capture reconciliation job ${job.id}: ${(dlqErr as Error).message}`,
              );
            });
        }
      });

      this.worker.on('error', (err: Error) => {
        this.logger.debug(`Reconciliation worker connection error: ${err.message}`);
      });

      this.logger.log('ReconciliationWorker started');
    } catch (err) {
      this.logger.warn(
        `ReconciliationWorker failed to start (Redis may be unavailable): ${(err as Error).message}`,
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.worker) {
      try {
        await this.worker.close();
      } catch {
        // ignore shutdown errors
      }
    }
  }

  private async processJob(job: Job): Promise<void> {
    if (job.name !== RECONCILIATION_JOB_NAMES.CHECK) {
      this.logger.warn(`Unexpected reconciliation job name="${job.name}" — skipping`);
      return;
    }

    const payload = job.data as ReconciliationJobPayload;
    this.logger.log(
      `Reconciliation check: jobId=${job.id} reason=${payload.reason} provider=${payload.provider ?? 'unknown'} attempt=${job.attemptsMade + 1}`,
    );

    // Phase 14: local DB check only — no real Payme/Click API calls yet.
    if (payload.transactionId) {
      const txn = await this.transactionsService.findById(payload.transactionId);
      if (!txn) {
        this.logger.warn(
          `Reconciliation job ${job.id}: transaction ${payload.transactionId} not found — completing`,
        );
        return;
      }
      this.logger.log(
        `Reconciliation job ${job.id}: transaction ${payload.transactionId} localStatus=${txn.status} — no mutation (Phase 14 foundation)`,
      );
    } else {
      this.logger.log(
        `Reconciliation job ${job.id}: no transactionId provided — foundation check complete`,
      );
    }
  }
}
