import { Injectable, Logger } from '@nestjs/common';
import { WebhookProcessingStatus, WebhookVerificationStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { FulfillmentService } from '../../fulfillment/fulfillment.service';
import { FulfillmentQueueProducer } from '../../queue/producers/fulfillment-queue.producer';
import { MockWebhookDto } from '../dto/mock-webhook.dto';
import { PaymentAuditService } from '../audit/payment-audit.service';
import { TransactionsService } from '../transactions/transactions.service';
import { WebhookIdempotencyService } from './webhook-idempotency.service';
import { WebhookVerificationService } from './webhook-verification.service';

export interface WebhookResult {
  received: boolean;
  alreadyProcessed: boolean;
  message?: string;
}

@Injectable()
export class WebhookService {
  private readonly logger = new Logger(WebhookService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly transactionsService: TransactionsService,
    private readonly verificationService: WebhookVerificationService,
    private readonly idempotencyService: WebhookIdempotencyService,
    private readonly auditService: PaymentAuditService,
    private readonly fulfillmentService: FulfillmentService,
    private readonly fulfillmentQueueProducer: FulfillmentQueueProducer,
  ) {}

  async processMockWebhook(
    dto: MockWebhookDto,
    rawHeaders: Record<string, string>,
  ): Promise<WebhookResult> {
    // 1. Log the raw webhook immediately — no idempotencyKey yet so every
    //    incoming call gets its own audit row regardless of outcome.
    const webhookLog = await this.prisma.webhookLog.create({
      data: {
        provider: 'MOCK',
        eventType: `payment.${dto.status.toLowerCase()}`,
        providerTransactionId: dto.providerTransactionId,
        payload: dto as any,
        headers: rawHeaders as any,
        signature: dto.signature,
      },
    });

    // 2. Verify signature.
    const signatureValid = this.verificationService.verifyMock(dto as any, dto.signature);
    await this.prisma.webhookLog.update({
      where: { id: webhookLog.id },
      data: {
        verificationStatus: signatureValid
          ? WebhookVerificationStatus.VERIFIED
          : WebhookVerificationStatus.FAILED,
        isVerified: signatureValid,
      },
    });

    if (!signatureValid) {
      await this.setProcessingStatus(webhookLog.id, WebhookProcessingStatus.REJECTED, 'Invalid signature');
      this.auditService.logSuspiciousWebhook('invalid_signature', dto.providerTransactionId, 'Signature mismatch');
      return { received: true, alreadyProcessed: false, message: 'Invalid webhook signature' };
    }

    // 3. Locate the transaction.
    const transaction = await this.transactionsService.findByProviderTransactionId(
      dto.providerTransactionId,
    );
    if (!transaction) {
      await this.setProcessingStatus(webhookLog.id, WebhookProcessingStatus.REJECTED, 'Unknown transaction');
      this.logger.warn(`Unknown providerTransactionId: ${dto.providerTransactionId}`);
      return { received: true, alreadyProcessed: false, message: 'Transaction not found' };
    }

    // 4. Idempotency check — has this event already moved the transaction to its
    //    terminal state?  (e.g. SUCCESS webhook but txn is already SUCCESS)
    if (this.idempotencyService.isAlreadyProcessed(transaction.status, dto.status)) {
      await this.setProcessingStatus(webhookLog.id, WebhookProcessingStatus.DUPLICATE);
      this.auditService.logDuplicateWebhook(dto.providerTransactionId, dto.status);
      return { received: true, alreadyProcessed: true };
    }

    // 5. Route to handler.
    if (dto.status === 'SUCCESS') {
      return this.handleSuccess(dto, transaction, webhookLog.id);
    }
    if (dto.status === 'FAILED') {
      return this.handleFailed(dto, transaction, webhookLog.id);
    }

    await this.setProcessingStatus(webhookLog.id, WebhookProcessingStatus.REJECTED, `Unrecognised status: ${dto.status}`);
    return { received: true, alreadyProcessed: false };
  }

  // ─── private helpers ───────────────────────────────────────────────────────

  private async handleSuccess(
    dto: MockWebhookDto,
    transaction: NonNullable<Awaited<ReturnType<TransactionsService['findByProviderTransactionId']>>>,
    webhookLogId: string,
  ): Promise<WebhookResult> {
    if (dto.amountUzs !== transaction.amountUzs) {
      const detail = `expected=${transaction.amountUzs} received=${dto.amountUzs}`;
      await this.setProcessingStatus(webhookLogId, WebhookProcessingStatus.REJECTED, `Amount mismatch: ${detail}`);
      this.auditService.logSuspiciousWebhook('amount_mismatch', dto.providerTransactionId, detail);
      return { received: true, alreadyProcessed: false, message: 'Amount mismatch — webhook rejected' };
    }

    await this.transactionsService.markSuccess(transaction.id, transaction.orderId, dto);
    await this.setProcessingStatus(webhookLogId, WebhookProcessingStatus.PROCESSED);
    this.auditService.logPaymentSuccess(transaction.id, transaction.orderId, dto.providerTransactionId);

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

    return { received: true, alreadyProcessed: false };
  }

  private async handleFailed(
    dto: MockWebhookDto,
    transaction: NonNullable<Awaited<ReturnType<TransactionsService['findByProviderTransactionId']>>>,
    webhookLogId: string,
  ): Promise<WebhookResult> {
    await this.transactionsService.markFailed(transaction.id, 'Payment failed via MOCK webhook', dto);
    await this.setProcessingStatus(webhookLogId, WebhookProcessingStatus.PROCESSED);
    this.auditService.logPaymentFailed(transaction.id, transaction.orderId, 'MOCK webhook FAILED');
    return { received: true, alreadyProcessed: false };
  }

  private async setProcessingStatus(
    webhookLogId: string,
    status: WebhookProcessingStatus,
    errorMessage?: string,
  ): Promise<void> {
    await this.prisma.webhookLog.update({
      where: { id: webhookLogId },
      data: {
        processingStatus: status,
        processedAt: new Date(),
        ...(errorMessage ? { errorMessage } : {}),
      },
    });
  }
}
