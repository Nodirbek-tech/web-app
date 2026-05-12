import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Worker } from 'bullmq';
import type { Job } from 'bullmq';
import { FULFILLMENT_JOB_NAMES, QUEUE_NAMES } from '../../queue/queue.constants';
import type { FulfillmentDeliveryPayload } from '../../queue/producers/fulfillment-queue.producer';
import type { RedisConfig } from '../../config/redis.config';
import { FulfillmentService } from '../fulfillment.service';

@Injectable()
export class FulfillmentWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(FulfillmentWorker.name);
  private worker: Worker | null = null;

  constructor(
    private readonly configService: ConfigService,
    private readonly fulfillmentService: FulfillmentService,
  ) {}

  onModuleInit(): void {
    try {
      const cfg = this.configService.get<RedisConfig>('redis')!;
      this.worker = new Worker(
        QUEUE_NAMES.FULFILLMENT,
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
        this.logger.log(`Job completed: jobId=${job.id} orderId=${(job.data as FulfillmentDeliveryPayload)?.orderId}`);
      });

      this.worker.on('failed', (job: Job | undefined, err: Error) => {
        this.logger.error(
          `Job failed: jobId=${job?.id} orderId=${(job?.data as FulfillmentDeliveryPayload)?.orderId} err=${err.message}`,
        );
      });

      this.worker.on('error', (err: Error) => {
        this.logger.debug(`Worker connection error: ${err.message}`);
      });

      this.logger.log('FulfillmentWorker started');
    } catch (err) {
      // Redis unavailable at boot — worker will not process jobs but app continues
      this.logger.warn(
        `FulfillmentWorker failed to start (Redis may be unavailable): ${(err as Error).message}`,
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
    if (job.name !== FULFILLMENT_JOB_NAMES.DELIVERY) {
      this.logger.warn(`Unexpected job name="${job.name}" — skipping`);
      return;
    }

    const payload = job.data as FulfillmentDeliveryPayload;
    if (!payload?.orderId) {
      this.logger.error(`Job ${job.id} has no orderId — discarding`);
      return;
    }

    this.logger.log(`Processing fulfillment: jobId=${job.id} orderId=${payload.orderId} attempt=${job.attemptsMade + 1}`);

    // FulfillmentService.enqueueOrderFulfillment already enforces full idempotency:
    // - order must exist, status must be PAID, no active fulfillment log may exist.
    // Safe to call directly — it skips silently if any check fails.
    await this.fulfillmentService.enqueueOrderFulfillment(payload.orderId);
  }
}
