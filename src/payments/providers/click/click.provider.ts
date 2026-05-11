import { Injectable, Logger } from '@nestjs/common';
import { OrderStatus, TransactionStatus } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { FulfillmentService } from '../../../fulfillment/fulfillment.service';
import { IPaymentProvider, PaymentSessionResult } from '../payment-provider.interface';
import { PaymentHealthCheckResult, PaymentProviderStatusResult } from '../payment-provider.types';
import { ClickSignatureService } from './click-signature.service';
import { ClickErrorMapper } from './click-error.mapper';
import { ClickWebhookDto } from './click.dto';
import { ClickWebhookResponse, CLICK_ACTIONS, CLICK_ERROR_CODES } from './click.types';

@Injectable()
export class ClickProvider implements IPaymentProvider {
  readonly providerName = 'CLICK';
  private readonly logger = new Logger(ClickProvider.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly signatureService: ClickSignatureService,
    private readonly errorMapper: ClickErrorMapper,
    private readonly fulfillmentService: FulfillmentService,
  ) {}

  // ─── IPaymentProvider ──────────────────────────────────────────────────────

  async createSession(orderNumber: string, amountUzs: number): Promise<PaymentSessionResult> {
    const sessionId = `click_sess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const paymentUrl = this.signatureService.getCheckoutUrl(orderNumber, amountUzs);
    return { providerTransactionId: orderNumber, paymentSessionId: sessionId, paymentUrl };
  }

  verifyWebhookSignature(payload: Record<string, unknown>, _signature: string): boolean {
    return this.signatureService.validateSignature(payload as any);
  }

  async checkHealth(): Promise<PaymentHealthCheckResult> {
    const serviceId = this.signatureService.getServiceId();
    const secretKey = this.signatureService['config'].get<string>('payment.click.secretKey', '');
    const healthy = serviceId > 0 && !!secretKey;
    return {
      provider: this.providerName,
      healthy,
      checkedAt: new Date(),
      ...(!healthy ? { error: 'Click service_id or secret_key not configured' } : {}),
    };
  }

  getProviderStatus(): PaymentProviderStatusResult {
    const serviceId = this.signatureService.getServiceId();
    return {
      provider: this.providerName,
      mode: 'click',
      configured: serviceId > 0,
      testMode: false,
      features: ['createSession', 'prepareWebhook', 'completeWebhook'],
    };
  }

  // ─── Webhook handler ───────────────────────────────────────────────────────

  async handleWebhook(dto: ClickWebhookDto, ipAddress?: string): Promise<ClickWebhookResponse> {
    const { click_trans_id, merchant_trans_id } = dto;

    // 1. Validate signature
    if (!this.signatureService.validateSignature(dto)) {
      this.logger.warn(`Click: invalid signature for click_trans_id=${click_trans_id}`);
      return this.errorMapper.signCheckFailed(click_trans_id, merchant_trans_id);
    }

    try {
      if (dto.action === CLICK_ACTIONS.PREPARE) {
        return await this.handlePrepare(dto, ipAddress);
      }
      if (dto.action === CLICK_ACTIONS.COMPLETE) {
        return await this.handleComplete(dto, ipAddress);
      }
      return this.errorMapper.error(click_trans_id, merchant_trans_id, CLICK_ERROR_CODES.ACTION_NOT_FOUND);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`Click webhook error action=${dto.action}: ${msg}`);
      return this.errorMapper.errorInRequest(click_trans_id, merchant_trans_id);
    }
  }

  // ─── Prepare (action=0) ────────────────────────────────────────────────────

  private async handlePrepare(dto: ClickWebhookDto, _ipAddress?: string): Promise<ClickWebhookResponse> {
    const { click_trans_id, merchant_trans_id, amount } = dto;

    // Locate order by order number (merchant_trans_id = orderNumber)
    const order = await this.prisma.order.findUnique({ where: { orderNumber: merchant_trans_id } });
    if (!order) {
      return this.errorMapper.userNotFound(click_trans_id, merchant_trans_id);
    }
    if (order.status !== OrderStatus.PENDING_PAYMENT) {
      return this.errorMapper.alreadyPaid(click_trans_id, merchant_trans_id);
    }

    // Amount check (Click sends UZS directly)
    if (Math.abs(amount - order.totalAmountUzs) > 1) {
      return this.errorMapper.incorrectAmount(click_trans_id, merchant_trans_id);
    }

    // Find existing or create Transaction
    let transaction = await this.prisma.transaction.findFirst({
      where: {
        orderId: order.id,
        provider: 'CLICK',
        status: { in: [TransactionStatus.PENDING, TransactionStatus.INITIATED] },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!transaction) {
      transaction = await this.prisma.transaction.create({
        data: {
          orderId: order.id,
          provider: 'CLICK',
          status: TransactionStatus.INITIATED,
          amountUzs: order.totalAmountUzs,
          currency: order.currency,
          providerTransactionId: merchant_trans_id,
          paymentSessionId: `click_sess_${Date.now()}`,
          rawProviderPayload: dto as any,
        },
      });
    }

    this.logger.log(`Click Prepare: click_trans_id=${click_trans_id} orderId=${order.id} txnId=${transaction.id}`);

    return this.errorMapper.success(click_trans_id, merchant_trans_id, {
      merchant_prepare_id: parseInt(transaction.id, 36) || Date.now(),
    });
  }

  // ─── Complete (action=1) ───────────────────────────────────────────────────

  private async handleComplete(dto: ClickWebhookDto, _ipAddress?: string): Promise<ClickWebhookResponse> {
    const { click_trans_id, merchant_trans_id, merchant_prepare_id, amount } = dto;

    // Click signals its own error
    if (dto.error < 0) {
      await this.handleClickError(merchant_trans_id, dto.error_note);
      return this.errorMapper.success(click_trans_id, merchant_trans_id, { merchant_confirm_id: Date.now() });
    }

    const order = await this.prisma.order.findUnique({ where: { orderNumber: merchant_trans_id } });
    if (!order) {
      return this.errorMapper.userNotFound(click_trans_id, merchant_trans_id);
    }

    // Idempotency: already completed
    if (order.status === OrderStatus.PAID || order.status === OrderStatus.COMPLETED || order.status === OrderStatus.FULFILLING) {
      return this.errorMapper.alreadyPaid(click_trans_id, merchant_trans_id);
    }

    const transaction = await this.prisma.transaction.findFirst({
      where: {
        orderId: order.id,
        provider: 'CLICK',
        status: { in: [TransactionStatus.PENDING, TransactionStatus.INITIATED] },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!transaction) {
      return this.errorMapper.transactionNotFound(click_trans_id, merchant_trans_id);
    }
    if (transaction.status === TransactionStatus.CANCELLED) {
      return this.errorMapper.transactionCancelled(click_trans_id, merchant_trans_id);
    }

    // Amount verification
    if (Math.abs(amount - transaction.amountUzs) > 1) {
      return this.errorMapper.incorrectAmount(click_trans_id, merchant_trans_id);
    }

    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.transaction.update({
        where: { id: transaction.id },
        data: {
          status: TransactionStatus.SUCCESS,
          paidAt: now,
          providerPaymentId: String(click_trans_id),
          rawProviderPayload: dto as any,
        },
      }),
      this.prisma.order.update({
        where: { id: order.id },
        data: { status: OrderStatus.PAID, paidAt: now },
      }),
    ]);

    this.logger.log(`Click Complete: click_trans_id=${click_trans_id} orderId=${order.id}`);

    setImmediate(() => {
      this.fulfillmentService.enqueueOrderFulfillment(order.id).catch((err) =>
        this.logger.error(`Fulfillment enqueue failed for order ${order.id}: ${err?.message}`),
      );
    });

    return this.errorMapper.success(click_trans_id, merchant_trans_id, {
      merchant_confirm_id: merchant_prepare_id ?? Date.now(),
    });
  }

  private async handleClickError(orderNumber: string, reason: string): Promise<void> {
    const order = await this.prisma.order.findUnique({ where: { orderNumber } });
    if (!order) return;

    const transaction = await this.prisma.transaction.findFirst({
      where: { orderId: order.id, provider: 'CLICK', status: { in: [TransactionStatus.PENDING, TransactionStatus.INITIATED] } },
      orderBy: { createdAt: 'desc' },
    });
    if (!transaction) return;

    await this.prisma.transaction.update({
      where: { id: transaction.id },
      data: { status: TransactionStatus.FAILED, failedAt: new Date(), failureReason: reason },
    });
  }
}
