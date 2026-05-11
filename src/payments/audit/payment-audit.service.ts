import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class PaymentAuditService {
  private readonly logger = new Logger('PaymentAudit');

  logSessionCreated(orderNumber: string, transactionId: string, provider: string): void {
    this.logger.log(
      `SESSION_CREATED orderNumber=${orderNumber} txn=${transactionId} provider=${provider}`,
    );
  }

  logPaymentSuccess(transactionId: string, orderId: string, providerTransactionId: string): void {
    this.logger.log(
      `PAYMENT_SUCCESS txn=${transactionId} order=${orderId} providerTxn=${providerTransactionId}`,
    );
  }

  logPaymentFailed(transactionId: string, orderId: string, reason: string): void {
    this.logger.warn(
      `PAYMENT_FAILED txn=${transactionId} order=${orderId} reason="${reason}"`,
    );
  }

  logSuspiciousWebhook(event: string, providerTransactionId: string, detail: string): void {
    this.logger.warn(
      `SUSPICIOUS_WEBHOOK event=${event} providerTxn=${providerTransactionId} detail="${detail}"`,
    );
  }

  logDuplicateWebhook(providerTransactionId: string, status: string): void {
    this.logger.log(
      `DUPLICATE_WEBHOOK providerTxn=${providerTransactionId} status=${status}`,
    );
  }
}
