import { Injectable, Inject, Logger } from '@nestjs/common';
import type { Queue } from 'bullmq';
import { QUEUE_PAYMENTS_TOKEN, PAYMENT_JOB_NAMES } from '../queue.constants';

export interface PaymentWebhookJobPayload {
  provider: string;
  transactionId?: string;
  orderId?: string;
  orderNumber?: string;
  providerTransactionId?: string;
  webhookLogId?: string;
  status?: string;
  amount?: number;
  currency?: 'UZS';
  receivedAt: string;
  rawReference?: string;
}

@Injectable()
export class PaymentQueueProducer {
  private readonly logger = new Logger(PaymentQueueProducer.name);

  constructor(
    @Inject(QUEUE_PAYMENTS_TOKEN)
    private readonly paymentsQueue: Queue,
  ) {}

  async enqueuePaymentWebhook(
    payload: PaymentWebhookJobPayload,
  ): Promise<{ queued: true; jobId: string }> {
    const ref =
      payload.providerTransactionId ??
      payload.transactionId ??
      payload.webhookLogId ??
      'unknown';
    const jobId = `payment:${payload.provider}:${ref}`;

    await this.paymentsQueue.add(PAYMENT_JOB_NAMES.WEBHOOK_PROCESSING, payload, {
      jobId,
      attempts: 5,
      backoff: { type: 'exponential', delay: 5_000 },
      removeOnComplete: { age: 86_400, count: 1_000 },
      removeOnFail: { count: 2_000 },
    });

    this.logger.log(
      `Payment webhook job enqueued: jobId=${jobId} provider=${payload.provider} status=${payload.status}`,
    );
    return { queued: true, jobId };
  }
}
