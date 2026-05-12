import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Worker } from 'bullmq';
import type { Job } from 'bullmq';
import { QUEUE_NAMES, PAYMENT_JOB_NAMES } from '../queue.constants';
import { PaymentWebhookService } from '../../payments/services/payment-webhook.service';
import { DlqService } from '../dlq.service';
import type { RedisConfig } from '../../config/redis.config';
import type { PaymentWebhookJobPayload } from '../producers/payment-queue.producer';

// Registered in PaymentsModule (not QueueModule) to avoid:
//   PaymentsModule → QueueModule → PaymentsModule (circular)
@Injectable()
export class PaymentWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PaymentWorker.name);
  private worker: Worker | null = null;

  constructor(
    private readonly configService: ConfigService,
    private readonly paymentWebhookService: PaymentWebhookService,
    private readonly dlqService: DlqService,
  ) {}

  onModuleInit(): void {
    try {
      const cfg = this.configService.get<RedisConfig>('redis')!;
      this.worker = new Worker(
        QUEUE_NAMES.PAYMENT,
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
          concurrency: 2,
        },
      );

      this.worker.on('completed', (job: Job) => {
        const p = job.data as PaymentWebhookJobPayload;
        this.logger.log(
          `Payment job completed: jobId=${job.id} provider=${p?.provider} status=${p?.status}`,
        );
      });

      this.worker.on('failed', (job: Job | undefined, err: Error) => {
        const p = job?.data as PaymentWebhookJobPayload | undefined;
        this.logger.error(
          `Payment job failed: jobId=${job?.id} provider=${p?.provider} err=${err.message}`,
        );

        if (!job) return;
        const maxAttempts = (job.opts as any)?.attempts ?? 1;
        if (job.attemptsMade >= maxAttempts) {
          this.dlqService
            .captureFailedJob({
              originalQueueName: 'payments',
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
                `[DLQ] Failed to capture payment job ${job.id}: ${(dlqErr as Error).message}`,
              );
            });
        }
      });

      this.worker.on('error', (err: Error) => {
        this.logger.debug(`Payment worker connection error: ${err.message}`);
      });

      this.logger.log('PaymentWorker started');
    } catch (err) {
      this.logger.warn(
        `PaymentWorker failed to start (Redis may be unavailable): ${(err as Error).message}`,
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
    if (job.name !== PAYMENT_JOB_NAMES.WEBHOOK_PROCESSING) {
      this.logger.warn(`Unexpected payment job name="${job.name}" — skipping`);
      return;
    }

    const payload = job.data as PaymentWebhookJobPayload;
    if (!payload?.providerTransactionId && !payload?.transactionId) {
      this.logger.error(
        `Payment job ${job.id} missing transaction reference — discarding`,
      );
      return;
    }

    const providerTransactionId =
      payload.providerTransactionId ?? payload.transactionId ?? '';

    this.logger.log(
      `Processing payment job: jobId=${job.id} provider=${payload.provider} status=${payload.status} attempt=${job.attemptsMade + 1}`,
    );

    if (payload.status === 'SUCCESS') {
      const result = await this.paymentWebhookService.processConfirmedPayment(
        providerTransactionId,
        payload.amount ?? 0,
        { jobId: job.id, provider: payload.provider, receivedAt: payload.receivedAt },
      );

      if (result.alreadyProcessed) {
        this.logger.log(
          `Payment job ${job.id}: already processed — skipping idempotently`,
        );
        return;
      }

      if (!result.success) {
        // Non-retryable: amount mismatch, transaction not found — complete job cleanly
        this.logger.warn(
          `Payment job ${job.id} non-retryable failure: ${result.error} — completing without retry`,
        );
        return;
      }
    } else if (payload.status === 'FAILED') {
      const result = await this.paymentWebhookService.processFailedPayment(
        providerTransactionId,
        `Payment failed via ${payload.provider} webhook`,
        { jobId: job.id, provider: payload.provider, receivedAt: payload.receivedAt },
      );

      if (result.alreadyProcessed) {
        this.logger.log(
          `Payment job ${job.id}: already processed as failed — skipping`,
        );
        return;
      }

      if (!result.success) {
        this.logger.warn(
          `Payment job ${job.id} failed processing: ${result.error} — completing`,
        );
      }
    } else {
      this.logger.warn(
        `Payment job ${job.id} unknown status="${payload.status}" — discarding`,
      );
    }
  }
}
