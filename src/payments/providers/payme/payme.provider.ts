import { Injectable, Logger } from '@nestjs/common';
import { OrderStatus, TransactionStatus } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { FulfillmentService } from '../../../fulfillment/fulfillment.service';
import { IPaymentProvider, PaymentSessionResult } from '../payment-provider.interface';
import { PaymentHealthCheckResult, PaymentProviderStatusResult } from '../payment-provider.types';
import { PaymeSignatureService } from './payme-signature.service';
import { PaymeErrorMapper } from './payme-error.mapper';
import {
  PaymeRpcResponse,
  PaymeCheckPerformParams,
  PaymeCreateTransactionParams,
  PaymePerformTransactionParams,
  PaymeCancelTransactionParams,
  PaymeCheckTransactionParams,
  PaymeGetStatementParams,
  PAYME_TRANSACTION_STATE,
} from './payme.types';

@Injectable()
export class PaymeProvider implements IPaymentProvider {
  readonly providerName = 'PAYME';
  private readonly logger = new Logger(PaymeProvider.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly signatureService: PaymeSignatureService,
    private readonly errorMapper: PaymeErrorMapper,
    private readonly fulfillmentService: FulfillmentService,
  ) {}

  // ─── IPaymentProvider ──────────────────────────────────────────────────────

  async createSession(orderNumber: string, amountUzs: number): Promise<PaymentSessionResult> {
    const amountTiyin = amountUzs * 100;
    const sessionId = `payme_sess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const paymentUrl = this.signatureService.getCheckoutUrl(orderNumber, amountTiyin);
    return { providerTransactionId: sessionId, paymentSessionId: sessionId, paymentUrl };
  }

  verifyWebhookSignature(_payload: Record<string, unknown>, signature: string): boolean {
    return this.signatureService.validateBasicAuth(signature);
  }

  async checkHealth(): Promise<PaymentHealthCheckResult> {
    const merchantId = this.signatureService.getMerchantId();
    return {
      provider: this.providerName,
      healthy: !!merchantId,
      checkedAt: new Date(),
      ...(!merchantId ? { error: 'PAYME_MERCHANT_ID not configured' } : {}),
    };
  }

  getProviderStatus(): PaymentProviderStatusResult {
    const merchantId = this.signatureService.getMerchantId();
    return {
      provider: this.providerName,
      mode: 'payme',
      configured: !!merchantId,
      testMode: false,
      features: ['createSession', 'checkPerformTransaction', 'createTransaction', 'performTransaction', 'cancelTransaction'],
    };
  }

  // ─── JSON-RPC request dispatcher ──────────────────────────────────────────

  async handleRpcRequest(
    body: Record<string, unknown>,
    authHeader: string | undefined,
  ): Promise<PaymeRpcResponse> {
    const id = (body['id'] as number | string) ?? 0;

    if (!this.signatureService.validateBasicAuth(authHeader)) {
      this.logger.warn('Payme: invalid Basic Auth header');
      return { error: this.errorMapper.insufficientPrivilege(), id };
    }

    const method = body['method'] as string;
    const params = (body['params'] ?? {}) as Record<string, unknown>;

    try {
      switch (method) {
        case 'CheckPerformTransaction':
          return { id, result: await this.checkPerformTransaction(params as unknown as PaymeCheckPerformParams) };
        case 'CreateTransaction':
          return { id, result: await this.createTransaction(params as unknown as PaymeCreateTransactionParams) };
        case 'PerformTransaction':
          return { id, result: await this.performTransaction(params as unknown as PaymePerformTransactionParams) };
        case 'CancelTransaction':
          return { id, result: await this.cancelTransaction(params as unknown as PaymeCancelTransactionParams) };
        case 'CheckTransaction':
          return { id, result: await this.checkTransaction(params as unknown as PaymeCheckTransactionParams) };
        case 'GetStatement':
          return { id, result: await this.getStatement(params as unknown as PaymeGetStatementParams) };
        default:
          return { error: { code: -32601, message: { en: `Method "${method}" not found`, ru: 'Метод не найден', uz: 'Metod topilmadi' }, data: method }, id };
      }
    } catch (err: any) {
      if (err?.paymeError) {
        return { error: err.paymeError, id };
      }
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`Payme RPC error on ${method}: ${msg}`);
      return { error: this.errorMapper.serverError(msg), id };
    }
  }

  // ─── Method handlers ───────────────────────────────────────────────────────

  private async checkPerformTransaction(
    params: PaymeCheckPerformParams,
  ): Promise<Record<string, unknown>> {
    const orderNumber = params.account?.order_id;
    const amountTiyin = params.amount;

    const order = await this.prisma.order.findUnique({ where: { orderNumber } });
    if (!order) {
      throw Object.assign(new Error('order_not_found'), { paymeError: this.errorMapper.orderNotFound(orderNumber) });
    }
    if (order.status !== OrderStatus.PENDING_PAYMENT) {
      throw Object.assign(new Error('order_not_available'), { paymeError: this.errorMapper.orderNotAvailable() });
    }

    const expectedTiyin = order.totalAmountUzs * 100;
    if (amountTiyin !== expectedTiyin) {
      throw Object.assign(new Error('amount_mismatch'), { paymeError: this.errorMapper.amountMismatch() });
    }

    return { allow: true };
  }

  private async createTransaction(
    params: PaymeCreateTransactionParams,
  ): Promise<Record<string, unknown>> {
    const { id: paymeId, amount, account } = params;
    const orderNumber = account?.order_id;

    const order = await this.prisma.order.findUnique({ where: { orderNumber } });
    if (!order) {
      throw Object.assign(new Error('order_not_found'), { paymeError: this.errorMapper.orderNotFound(orderNumber) });
    }
    if (order.status !== OrderStatus.PENDING_PAYMENT) {
      throw Object.assign(new Error('order_not_available'), { paymeError: this.errorMapper.orderNotAvailable() });
    }

    const expectedTiyin = order.totalAmountUzs * 100;
    if (amount !== expectedTiyin) {
      throw Object.assign(new Error('amount_mismatch'), { paymeError: this.errorMapper.amountMismatch() });
    }

    // Check if this Payme transaction already exists
    const existing = await this.prisma.transaction.findFirst({
      where: { providerPaymentId: paymeId },
    });
    if (existing) {
      // Idempotent — return existing
      return {
        create_time: existing.createdAt.getTime(),
        transaction: paymeId,
        state: existing.status === TransactionStatus.CANCELLED
          ? PAYME_TRANSACTION_STATE.CANCELLED_BEFORE_PERFORM
          : PAYME_TRANSACTION_STATE.PENDING,
        receivers: null,
      };
    }

    // Find or create our Transaction record for this order
    let transaction = await this.prisma.transaction.findFirst({
      where: {
        orderId: order.id,
        provider: 'PAYME',
        status: { in: [TransactionStatus.PENDING, TransactionStatus.INITIATED] },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (transaction) {
      transaction = await this.prisma.transaction.update({
        where: { id: transaction.id },
        data: { providerPaymentId: paymeId, status: TransactionStatus.INITIATED },
      });
    } else {
      transaction = await this.prisma.transaction.create({
        data: {
          orderId: order.id,
          provider: 'PAYME',
          status: TransactionStatus.INITIATED,
          amountUzs: order.totalAmountUzs,
          currency: order.currency,
          providerTransactionId: `payme_sess_${Date.now()}`,
          paymentSessionId: `payme_sess_${Date.now()}`,
          providerPaymentId: paymeId,
          rawProviderPayload: params as any,
        },
      });
    }

    this.logger.log(`Payme CreateTransaction: paymeId=${paymeId} orderId=${order.id}`);

    return {
      create_time: transaction.createdAt.getTime(),
      transaction: paymeId,
      state: PAYME_TRANSACTION_STATE.PENDING,
      receivers: null,
    };
  }

  private async performTransaction(
    params: PaymePerformTransactionParams,
  ): Promise<Record<string, unknown>> {
    const { id: paymeId } = params;

    const transaction = await this.prisma.transaction.findFirst({
      where: { providerPaymentId: paymeId },
    });
    if (!transaction) {
      throw Object.assign(new Error('transaction_not_found'), { paymeError: this.errorMapper.transactionNotFound(paymeId) });
    }
    if (transaction.status === TransactionStatus.CANCELLED) {
      throw Object.assign(new Error('cannot_perform'), { paymeError: this.errorMapper.cannotPerform() });
    }

    // Idempotent
    if (transaction.status === TransactionStatus.SUCCESS) {
      return {
        transaction: paymeId,
        perform_time: transaction.paidAt?.getTime() ?? Date.now(),
        state: PAYME_TRANSACTION_STATE.COMPLETED,
      };
    }

    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.transaction.update({
        where: { id: transaction.id },
        data: { status: TransactionStatus.SUCCESS, paidAt: now, rawProviderPayload: params as any },
      }),
      this.prisma.order.update({
        where: { id: transaction.orderId },
        data: { status: OrderStatus.PAID, paidAt: now },
      }),
    ]);

    this.logger.log(`Payme PerformTransaction: paymeId=${paymeId} orderId=${transaction.orderId}`);

    setImmediate(() => {
      this.fulfillmentService.enqueueOrderFulfillment(transaction.orderId).catch((err) =>
        this.logger.error(`Fulfillment enqueue failed for order ${transaction.orderId}: ${err?.message}`),
      );
    });

    return {
      transaction: paymeId,
      perform_time: now.getTime(),
      state: PAYME_TRANSACTION_STATE.COMPLETED,
    };
  }

  private async cancelTransaction(
    params: PaymeCancelTransactionParams,
  ): Promise<Record<string, unknown>> {
    const { id: paymeId, reason } = params;

    const transaction = await this.prisma.transaction.findFirst({
      where: { providerPaymentId: paymeId },
    });
    if (!transaction) {
      throw Object.assign(new Error('transaction_not_found'), { paymeError: this.errorMapper.transactionNotFound(paymeId) });
    }

    let state: number;
    const now = new Date();

    if (transaction.status === TransactionStatus.SUCCESS) {
      // Already performed — Payme state -2
      state = PAYME_TRANSACTION_STATE.CANCELLED_AFTER_PERFORM;
    } else {
      state = PAYME_TRANSACTION_STATE.CANCELLED_BEFORE_PERFORM;
    }

    if (transaction.status !== TransactionStatus.CANCELLED) {
      await this.prisma.transaction.update({
        where: { id: transaction.id },
        data: {
          status: TransactionStatus.CANCELLED,
          failedAt: now,
          failureReason: `Payme cancelled, reason=${reason}`,
          rawProviderPayload: params as any,
        },
      });
    }

    this.logger.log(`Payme CancelTransaction: paymeId=${paymeId} reason=${reason} state=${state}`);

    return { transaction: paymeId, cancel_time: now.getTime(), state };
  }

  private async checkTransaction(
    params: PaymeCheckTransactionParams,
  ): Promise<Record<string, unknown>> {
    const { id: paymeId } = params;

    const transaction = await this.prisma.transaction.findFirst({
      where: { providerPaymentId: paymeId },
    });
    if (!transaction) {
      throw Object.assign(new Error('transaction_not_found'), { paymeError: this.errorMapper.transactionNotFound(paymeId) });
    }

    let state: number;
    if (transaction.status === TransactionStatus.CANCELLED) {
      state = transaction.paidAt
        ? PAYME_TRANSACTION_STATE.CANCELLED_AFTER_PERFORM
        : PAYME_TRANSACTION_STATE.CANCELLED_BEFORE_PERFORM;
    } else if (transaction.status === TransactionStatus.SUCCESS) {
      state = PAYME_TRANSACTION_STATE.COMPLETED;
    } else {
      state = PAYME_TRANSACTION_STATE.PENDING;
    }

    return {
      create_time: transaction.createdAt.getTime(),
      perform_time: transaction.paidAt?.getTime() ?? 0,
      cancel_time: transaction.failedAt?.getTime() ?? 0,
      transaction: paymeId,
      state,
      reason: null,
    };
  }

  private async getStatement(
    params: PaymeGetStatementParams,
  ): Promise<Record<string, unknown>> {
    const { from, to } = params;
    const fromDate = new Date(from);
    const toDate = new Date(to);

    const transactions = await this.prisma.transaction.findMany({
      where: {
        provider: 'PAYME',
        providerPaymentId: { not: null },
        createdAt: { gte: fromDate, lte: toDate },
      },
      orderBy: { createdAt: 'asc' },
    });

    const rows = transactions.map((t) => {
      let state: number;
      if (t.status === TransactionStatus.CANCELLED) {
        state = t.paidAt
          ? PAYME_TRANSACTION_STATE.CANCELLED_AFTER_PERFORM
          : PAYME_TRANSACTION_STATE.CANCELLED_BEFORE_PERFORM;
      } else if (t.status === TransactionStatus.SUCCESS) {
        state = PAYME_TRANSACTION_STATE.COMPLETED;
      } else {
        state = PAYME_TRANSACTION_STATE.PENDING;
      }
      return {
        id: t.providerPaymentId,
        time: t.createdAt.getTime(),
        amount: t.amountUzs * 100,
        account: { order_id: t.orderId },
        create_time: t.createdAt.getTime(),
        perform_time: t.paidAt?.getTime() ?? 0,
        cancel_time: t.failedAt?.getTime() ?? 0,
        transaction: t.providerPaymentId,
        state,
        reason: null,
        receivers: null,
      };
    });

    return { transactions: rows };
  }

  // ─── Error handling wrapper ────────────────────────────────────────────────

  async handleRpcRequestSafe(
    body: Record<string, unknown>,
    authHeader: string | undefined,
  ): Promise<PaymeRpcResponse> {
    const id = (body['id'] as number | string) ?? 0;
    try {
      const response = await this.handleRpcRequest(body, authHeader);
      // Convert thrown PaymeError objects to proper error responses
      return response;
    } catch (err: any) {
      if (err?.paymeError) {
        return { error: err.paymeError, id };
      }
      return { error: this.errorMapper.serverError(err?.message), id };
    }
  }
}
