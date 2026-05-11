import { Injectable } from '@nestjs/common';
import { OrderStatus, PaymentProvider, Prisma, TransactionStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { RealtimeService } from '../../realtime/realtime.service';

export interface CreateTransactionInput {
  orderId: string;
  provider: PaymentProvider;
  amountUzs: number;
  currency: string;
  providerTransactionId: string;
  paymentSessionId: string;
  paymentUrl: string;
  idempotencyKey?: string;
}

@Injectable()
export class TransactionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
  ) {}

  async createPending(input: CreateTransactionInput) {
    return this.prisma.transaction.create({
      data: {
        orderId: input.orderId,
        provider: input.provider,
        status: TransactionStatus.PENDING,
        amountUzs: input.amountUzs,
        currency: input.currency,
        providerTransactionId: input.providerTransactionId,
        paymentSessionId: input.paymentSessionId,
        paymentUrl: input.paymentUrl,
        ...(input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : {}),
      },
    });
  }

  async findPendingByOrderAndProvider(orderId: string, provider: PaymentProvider) {
    return this.prisma.transaction.findFirst({
      where: {
        orderId,
        provider,
        status: { in: [TransactionStatus.PENDING, TransactionStatus.INITIATED] },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findByProviderTransactionId(providerTransactionId: string) {
    return this.prisma.transaction.findFirst({
      where: { providerTransactionId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findById(id: string) {
    return this.prisma.transaction.findUnique({ where: { id } });
  }

  /** Atomically marks transaction SUCCESS and order PAID inside a Prisma transaction. */
  async markSuccess(transactionId: string, orderId: string, rawPayload?: unknown): Promise<void> {
    const now = new Date();
    const [txn, order] = await this.prisma.$transaction([
      this.prisma.transaction.update({
        where: { id: transactionId },
        data: {
          status: TransactionStatus.SUCCESS,
          paidAt: now,
          ...(rawPayload !== undefined
            ? { rawProviderPayload: rawPayload as Prisma.InputJsonValue }
            : {}),
        },
      }),
      this.prisma.order.update({
        where: { id: orderId },
        data: { status: OrderStatus.PAID, paidAt: now },
        select: { orderNumber: true, id: true },
      }),
    ]);

    this.realtime.publishPaymentStatusChanged({
      transactionId,
      orderId,
      orderNumber: order.orderNumber,
      status: TransactionStatus.SUCCESS,
      provider: txn.provider,
    });
    this.realtime.publishOrderStatusChanged({
      orderNumber: order.orderNumber,
      orderId,
      status: OrderStatus.PAID,
    });
    this.realtime.publishAdminStatsUpdated();
  }

  /** Marks transaction FAILED (order stays PENDING_PAYMENT). */
  async markFailed(
    transactionId: string,
    failureReason: string,
    rawPayload?: unknown,
  ): Promise<void> {
    const txn = await this.prisma.transaction.update({
      where: { id: transactionId },
      data: {
        status: TransactionStatus.FAILED,
        failedAt: new Date(),
        failureReason,
        ...(rawPayload !== undefined
          ? { rawProviderPayload: rawPayload as Prisma.InputJsonValue }
          : {}),
      },
    });

    const order = await this.prisma.order.findUnique({
      where: { id: txn.orderId },
      select: { orderNumber: true },
    });

    if (order) {
      this.realtime.publishPaymentStatusChanged({
        transactionId,
        orderId: txn.orderId,
        orderNumber: order.orderNumber,
        status: TransactionStatus.FAILED,
        provider: txn.provider,
        isFailed: true,
      });
      this.realtime.publishAdminStatsUpdated();
    }
  }
}
