import { Injectable, Logger } from '@nestjs/common';
import { OrderStatus, TransactionStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { FulfillmentService } from '../../fulfillment/fulfillment.service';
import { FulfillmentQueueProducer } from '../../queue/producers/fulfillment-queue.producer';
import { TransactionsService } from '../transactions/transactions.service';
import { PaymentAuditService } from '../audit/payment-audit.service';
import { PaymentIdempotencyService } from './payment-idempotency.service';

export interface WebhookPipelineResult {
  success: boolean;
  alreadyProcessed: boolean;
  orderId?: string;
  error?: string;
}

@Injectable()
export class PaymentWebhookService {
  private readonly logger = new Logger(PaymentWebhookService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly transactionsService: TransactionsService,
    private readonly fulfillmentService: FulfillmentService,
    private readonly fulfillmentQueueProducer: FulfillmentQueueProducer,
    private readonly auditService: PaymentAuditService,
    private readonly idempotencyService: PaymentIdempotencyService,
  ) {}

  async processConfirmedPayment(
    providerTransactionId: string,
    amountUzs: number,
    rawPayload: unknown,
    providerPaymentId?: string,
  ): Promise<WebhookPipelineResult> {
    const transaction = await this.transactionsService.findByProviderTransactionId(providerTransactionId);
    if (!transaction) {
      return { success: false, alreadyProcessed: false, error: 'Transaction not found' };
    }

    if (this.idempotencyService.shouldRejectDuplicate(transaction.status, 'SUCCESS')) {
      return { success: true, alreadyProcessed: true, orderId: transaction.orderId };
    }

    if (transaction.amountUzs !== amountUzs) {
      this.auditService.logSuspiciousWebhook(
        'amount_mismatch',
        providerTransactionId,
        `expected=${transaction.amountUzs} received=${amountUzs}`,
      );
      return { success: false, alreadyProcessed: false, error: 'Amount mismatch' };
    }

    await this.transactionsService.markSuccess(transaction.id, transaction.orderId, rawPayload);
    this.auditService.logPaymentSuccess(transaction.id, transaction.orderId, providerTransactionId);

    const orderId = transaction.orderId;
    setImmediate(async () => {
      try {
        const enqueued = await this.fulfillmentQueueProducer.enqueueFulfillmentDelivery({ orderId });
        if (!enqueued) {
          this.logger.warn(`Queue enqueue failed for order ${orderId} — falling back to direct fulfillment`);
          await this.fulfillmentService.enqueueOrderFulfillment(orderId);
        }
      } catch (err) {
        this.logger.error(`Fulfillment trigger failed for order ${orderId}: ${(err as Error).message}`);
      }
    });

    return { success: true, alreadyProcessed: false, orderId: transaction.orderId };
  }

  async processFailedPayment(
    providerTransactionId: string,
    reason: string,
    rawPayload: unknown,
  ): Promise<WebhookPipelineResult> {
    const transaction = await this.transactionsService.findByProviderTransactionId(providerTransactionId);
    if (!transaction) {
      return { success: false, alreadyProcessed: false, error: 'Transaction not found' };
    }

    if (this.idempotencyService.shouldRejectDuplicate(transaction.status, 'FAILED')) {
      return { success: true, alreadyProcessed: true };
    }

    await this.transactionsService.markFailed(transaction.id, reason, rawPayload);
    this.auditService.logPaymentFailed(transaction.id, transaction.orderId, reason);

    return { success: true, alreadyProcessed: false };
  }

  async findTransactionByOrderNumber(orderNumber: string) {
    const order = await this.prisma.order.findUnique({ where: { orderNumber } });
    if (!order) return null;
    return this.prisma.transaction.findFirst({
      where: { orderId: order.id },
      orderBy: { createdAt: 'desc' },
    });
  }

  async markTransactionExpired(transactionId: string): Promise<void> {
    await this.prisma.transaction.update({
      where: { id: transactionId },
      data: { status: TransactionStatus.EXPIRED, failedAt: new Date(), failureReason: 'Session expired' },
    });
  }

  async expireStaleTransactions(olderThanMinutes = 60): Promise<number> {
    const cutoff = new Date(Date.now() - olderThanMinutes * 60 * 1000);
    const result = await this.prisma.transaction.updateMany({
      where: {
        status: { in: [TransactionStatus.PENDING, TransactionStatus.INITIATED] },
        createdAt: { lt: cutoff },
      },
      data: { status: TransactionStatus.EXPIRED, failedAt: new Date(), failureReason: 'Session expired' },
    });
    if (result.count > 0) {
      this.logger.log(`Expired ${result.count} stale transaction(s)`);
    }
    return result.count;
  }
}
