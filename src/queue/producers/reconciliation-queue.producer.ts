import { Injectable, Inject, Logger } from '@nestjs/common';
import type { Queue } from 'bullmq';
import { QUEUE_RECONCILIATION_TOKEN, RECONCILIATION_JOB_NAMES } from '../queue.constants';

export interface ReconciliationJobPayload {
  provider?: string;
  orderId?: string;
  transactionId?: string;
  reason: 'manual' | 'scheduled' | 'payment_retry' | 'unknown';
  requestedBy?: string;
  requestedAt: string;
}

@Injectable()
export class ReconciliationQueueProducer {
  private readonly logger = new Logger(ReconciliationQueueProducer.name);

  constructor(
    @Inject(QUEUE_RECONCILIATION_TOKEN)
    private readonly reconciliationQueue: Queue,
  ) {}

  async enqueueReconciliationJob(
    payload: ReconciliationJobPayload,
  ): Promise<{ queued: true; jobId: string }> {
    const ref = payload.transactionId ?? payload.orderId ?? Date.now().toString();
    const jobId = `reconciliation:${payload.reason}:${ref}`;

    await this.reconciliationQueue.add(RECONCILIATION_JOB_NAMES.CHECK, payload, {
      jobId,
      attempts: 3,
      backoff: { type: 'exponential', delay: 10_000 },
      removeOnComplete: { age: 86_400, count: 500 },
      removeOnFail: { count: 1_000 },
    });

    this.logger.log(
      `Reconciliation job enqueued: jobId=${jobId} reason=${payload.reason} provider=${payload.provider ?? 'unknown'}`,
    );
    return { queued: true, jobId };
  }
}
