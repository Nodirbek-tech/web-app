import { Injectable, Inject, Logger } from '@nestjs/common';
import type { Queue } from 'bullmq';
import { QUEUE_FULFILLMENT_TOKEN, FULFILLMENT_JOB_NAMES } from '../queue.constants';

export interface FulfillmentDeliveryPayload {
  orderId: string;
  orderNumber?: string;
}

@Injectable()
export class FulfillmentQueueProducer {
  private readonly logger = new Logger(FulfillmentQueueProducer.name);

  constructor(
    @Inject(QUEUE_FULFILLMENT_TOKEN)
    private readonly fulfillmentQueue: Queue,
  ) {}

  async enqueueFulfillmentDelivery(payload: FulfillmentDeliveryPayload): Promise<boolean> {
    const jobId = `fulfillment:order:${payload.orderId}`;
    try {
      await this.fulfillmentQueue.add(
        FULFILLMENT_JOB_NAMES.DELIVERY,
        payload,
        {
          jobId,
          attempts: 3,
          backoff: { type: 'exponential', delay: 5_000 },
          removeOnComplete: { age: 86_400, count: 1_000 },
          removeOnFail: { count: 500 },
        },
      );
      this.logger.log(`Fulfillment job enqueued: jobId=${jobId} orderId=${payload.orderId}`);
      return true;
    } catch (err) {
      this.logger.error(
        `Failed to enqueue fulfillment job for orderId=${payload.orderId}: ${(err as Error).message}`,
      );
      return false;
    }
  }
}
