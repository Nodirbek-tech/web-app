import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Worker } from 'bullmq';
import type { Job } from 'bullmq';
import { QUEUE_NAMES, REFERRAL_JOB_NAMES } from '../queue.constants';
import { ReferralRewardEngineService } from '../../referrals/services/referral-reward-engine.service';
import { DlqService } from '../dlq.service';
import type { RedisConfig } from '../../config/redis.config';
import type { ReferralRewardJobPayload } from '../producers/referral-queue.producer';

@Injectable()
export class ReferralWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ReferralWorker.name);
  private worker: Worker | null = null;

  constructor(
    private readonly configService: ConfigService,
    private readonly referralRewardEngine: ReferralRewardEngineService,
    private readonly dlqService: DlqService,
  ) {}

  onModuleInit(): void {
    try {
      const cfg = this.configService.get<RedisConfig>('redis')!;
      this.worker = new Worker(
        QUEUE_NAMES.REFERRAL,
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
          concurrency: 3,
        },
      );

      this.worker.on('completed', (job: Job) => {
        this.logger.log(
          `Referral job completed: jobId=${job.id} orderId=${(job.data as ReferralRewardJobPayload)?.orderId}`,
        );
      });

      this.worker.on('failed', (job: Job | undefined, err: Error) => {
        this.logger.error(
          `Referral job failed: jobId=${job?.id} orderId=${(job?.data as ReferralRewardJobPayload)?.orderId} err=${err.message}`,
        );

        if (!job) return;
        const maxAttempts = (job.opts as any)?.attempts ?? 1;
        if (job.attemptsMade >= maxAttempts) {
          this.dlqService
            .captureFailedJob({
              originalQueueName: 'referrals',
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
                `[DLQ] Failed to capture referral job ${job.id}: ${(dlqErr as Error).message}`,
              );
            });
        }
      });

      this.worker.on('error', (err: Error) => {
        this.logger.debug(`Referral worker connection error: ${err.message}`);
      });

      this.logger.log('ReferralWorker started');
    } catch (err) {
      // Redis unavailable at boot — worker will not process jobs but app continues
      this.logger.warn(
        `ReferralWorker failed to start (Redis may be unavailable): ${(err as Error).message}`,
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
    if (job.name !== REFERRAL_JOB_NAMES.REWARD) {
      this.logger.warn(`Unexpected job name="${job.name}" — skipping`);
      return;
    }

    const payload = job.data as ReferralRewardJobPayload;
    if (!payload?.orderId) {
      this.logger.error(`Referral job ${job.id} has no orderId — discarding`);
      return;
    }

    this.logger.log(
      `Processing referral reward: jobId=${job.id} orderId=${payload.orderId} attempt=${job.attemptsMade + 1}`,
    );

    // ReferralRewardEngineService.processCompletedOrder is fully idempotent:
    // - skips if no referrer exists on the order's user
    // - skips if relationship fraud-flagged
    // - skips if ReferralReward already exists for orderId+inviterUserId (DB unique index)
    // - skips if relationship.rewardIssued is already true
    // Safe to call on every retry without creating duplicate rewards.
    await this.referralRewardEngine.processCompletedOrder(payload.orderId);
  }
}
