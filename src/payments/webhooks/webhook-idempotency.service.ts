import { Injectable } from '@nestjs/common';
import { TransactionStatus } from '@prisma/client';

@Injectable()
export class WebhookIdempotencyService {
  /** Stable key for a given (providerTransactionId, status) pair. */
  buildKey(providerTransactionId: string, status: string): string {
    return `${providerTransactionId}:${status.toUpperCase()}`;
  }

  /**
   * Returns true when the current transaction state already reflects
   * the incoming webhook event — meaning it has already been processed.
   */
  isAlreadyProcessed(
    currentTransactionStatus: TransactionStatus,
    incomingWebhookStatus: string,
  ): boolean {
    const s = incomingWebhookStatus.toUpperCase();
    if (s === 'SUCCESS' && currentTransactionStatus === TransactionStatus.SUCCESS) return true;
    if (s === 'FAILED' && currentTransactionStatus === TransactionStatus.FAILED) return true;
    return false;
  }
}
