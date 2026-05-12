import { Injectable, Inject, Logger } from '@nestjs/common';
import type { Queue } from 'bullmq';
import { QUEUE_REFERRALS_TOKEN, REFERRAL_JOB_NAMES } from '../queue.constants';

export interface ReferralRewardJobPayload {
  orderId: string;
}

@Injectable()
export class ReferralQueueProducer {
  private readonly logger = new Logger(ReferralQueueProducer.name);

  constructor(
    @Inject(QUEUE_REFERRALS_TOKEN)
    private readonly referralQueue: Queue,
  ) {}

  async enqueueReferralRewardJob(orderId: string): Promise<void> {
    const jobId = `referral-reward:${orderId}`;
    try {
      await this.referralQueue.add(
        REFERRAL_JOB_NAMES.REWARD,
        { orderId } satisfies ReferralRewardJobPayload,
        {
          jobId,
          attempts: 5,
          backoff: { type: 'exponential', delay: 5_000 },
          removeOnComplete: { count: 1_000 },
          removeOnFail: { count: 5_000 },
        },
      );
      this.logger.log(`Referral reward job enqueued: jobId=${jobId} orderId=${orderId}`);
    } catch (err) {
      this.logger.error(
        `Failed to enqueue referral reward job for orderId=${orderId}: ${(err as Error).message}`,
      );
      throw err;
    }
  }
}
