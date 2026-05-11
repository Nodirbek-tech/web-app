import { Injectable } from '@nestjs/common';
import { TransactionStatus } from '@prisma/client';

@Injectable()
export class PaymentIdempotencyService {
  isTerminalStatus(status: TransactionStatus): boolean {
    switch (status) {
      case TransactionStatus.SUCCESS:
      case TransactionStatus.FAILED:
      case TransactionStatus.CANCELLED:
      case TransactionStatus.REFUNDED:
      case TransactionStatus.EXPIRED:
        return true;
      default:
        return false;
    }
  }

  isAlreadyCompleted(status: TransactionStatus): boolean {
    return status === TransactionStatus.SUCCESS;
  }

  isAlreadyCancelled(status: TransactionStatus): boolean {
    return status === TransactionStatus.CANCELLED || status === TransactionStatus.FAILED;
  }

  shouldRejectDuplicate(currentStatus: TransactionStatus, incomingEvent: 'SUCCESS' | 'FAILED' | 'CANCELLED'): boolean {
    if (incomingEvent === 'SUCCESS' && currentStatus === TransactionStatus.SUCCESS) return true;
    if (incomingEvent === 'FAILED' && this.isAlreadyCancelled(currentStatus)) return true;
    if (incomingEvent === 'CANCELLED' && this.isAlreadyCancelled(currentStatus)) return true;
    return false;
  }

  generateIdempotencyKey(provider: string, providerTransactionId: string, event: string): string {
    return `${provider}:${providerTransactionId}:${event}`;
  }
}
