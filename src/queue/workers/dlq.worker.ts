import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Worker } from 'bullmq';
import type { Job } from 'bullmq';
import { DLQ_JOB_NAMES, QUEUE_NAMES, type DlqJobPayload } from '../queue.constants';
import type { RedisConfig } from '../../config/redis.config';

const POISON_REPLAY_THRESHOLD = 3;
const POISON_ERROR_KEYWORDS = [
  'ValidationError',
  'validation failed',
  'invalid input',
  'schema validation',
  'BadRequestException',
  'ForbiddenException',
  'ZodError',
  'PrismaClientKnownRequestError',
];

@Injectable()
export class DlqWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DlqWorker.name);
  private worker: Worker | null = null;

  constructor(private readonly configService: ConfigService) {}

  onModuleInit(): void {
    try {
      const cfg = this.configService.get<RedisConfig>('redis')!;
      this.worker = new Worker(
        QUEUE_NAMES.DLQ,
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
        const d = (job.data ?? {}) as Partial<DlqJobPayload>;
        this.logger.log(
          `[DLQ] Processed capture: dlqJobId=${job.id} queue=${d.originalQueueName} originalJobId=${d.originalJobId} poison=${d.poison ?? false}`,
        );
      });

      this.worker.on('failed', (job: Job | undefined, err: Error) => {
        this.logger.error(
          `[DLQ] Worker job failed: dlqJobId=${job?.id} err=${err.message}`,
        );
      });

      this.worker.on('error', (err: Error) => {
        this.logger.debug(`[DLQ] Worker connection error: ${err.message}`);
      });

      this.logger.log('DlqWorker started');
    } catch (err) {
      this.logger.warn(
        `DlqWorker failed to start (Redis may be unavailable): ${(err as Error).message}`,
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.worker) {
      try {
        await this.worker.close();
      } catch {
        // ignore
      }
    }
  }

  private async processJob(job: Job): Promise<void> {
    if (job.name !== DLQ_JOB_NAMES.FAILED_JOB_CAPTURED) {
      this.logger.warn(`[DLQ] Unexpected job name="${job.name}" — skipping`);
      return;
    }

    const payload = job.data as DlqJobPayload;

    this.logger.warn(
      `[DLQ] CAPTURED FAILURE: queue=${payload.originalQueueName} originalJobId=${payload.originalJobId} reason="${payload.failedReason}" attempts=${payload.attemptsMade}/${payload.maxAttempts}`,
    );

    // Run poison detection and update job data if needed
    const poisonResult = this.checkPoison(payload);
    if (poisonResult.isPoison && !payload.poison) {
      try {
        await job.updateData({
          ...payload,
          poison: true,
          poisonReason: poisonResult.reason,
        } satisfies DlqJobPayload);
        this.logger.warn(
          `[DLQ] Job marked as poison: ${job.id} — ${poisonResult.reason}`,
        );
      } catch (err) {
        this.logger.warn(
          `[DLQ] Could not update poison flag for ${job.id}: ${(err as Error).message}`,
        );
      }
    }

    // Diagnostic log
    if (payload.stacktrace?.length > 0) {
      this.logger.debug(
        `[DLQ] Stacktrace for ${job.id}: ${payload.stacktrace[0]}`,
      );
    }
  }

  private checkPoison(payload: DlqJobPayload): { isPoison: boolean; reason: string | null } {
    if (payload.replayCount >= POISON_REPLAY_THRESHOLD) {
      return {
        isPoison: true,
        reason: `Replay count ${payload.replayCount} exceeds threshold ${POISON_REPLAY_THRESHOLD}`,
      };
    }

    const errorText = [payload.failedReason, ...(payload.stacktrace ?? [])].join(' ');
    for (const keyword of POISON_ERROR_KEYWORDS) {
      if (errorText.includes(keyword)) {
        return { isPoison: true, reason: `Permanent failure indicator: "${keyword}"` };
      }
    }

    if (!payload.originalJobData || Object.keys(payload.originalJobData).length === 0) {
      return { isPoison: true, reason: 'Original job data is empty or missing' };
    }

    return { isPoison: false, reason: null };
  }
}
