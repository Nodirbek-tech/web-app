import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { OrderStatus } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { PaymentAuditService } from './audit/payment-audit.service';
import { CreatePaymentSessionDto } from './dto/create-payment-session.dto';
import {
  PaymentSessionResponseDto,
  PaymentStatusResponseDto,
} from './dto/payment-status-response.dto';
import { PaymentProviderFactory } from './providers/payment-provider.factory';
import { TransactionsService } from './transactions/transactions.service';

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly transactionsService: TransactionsService,
    private readonly providerFactory: PaymentProviderFactory,
    private readonly auditService: PaymentAuditService,
  ) {}

  async createSession(dto: CreatePaymentSessionDto): Promise<PaymentSessionResponseDto> {
    // 1. Resolve order — amount always comes from DB, never from client.
    const order = await this.prisma.order.findUnique({
      where: { orderNumber: dto.orderNumber },
    });
    if (!order) {
      throw new NotFoundException(`Order "${dto.orderNumber}" not found`);
    }
    if (order.status !== OrderStatus.PENDING_PAYMENT) {
      throw new BadRequestException(
        `Cannot create payment session: order status is "${order.status}", expected "PENDING_PAYMENT"`,
      );
    }

    // 2. Return existing pending session to prevent duplicates.
    const existing = await this.transactionsService.findPendingByOrderAndProvider(
      order.id,
      dto.provider,
    );
    if (existing) {
      return this.toSessionResponse(order.orderNumber, existing);
    }

    // 3. Delegate session creation to the provider.
    const provider = this.providerFactory.getProvider(dto.provider);
    const session = await provider.createSession(order.orderNumber, order.totalAmountUzs);

    // 4. Persist the transaction record.
    const transaction = await this.transactionsService.createPending({
      orderId: order.id,
      provider: dto.provider,
      amountUzs: order.totalAmountUzs,
      currency: order.currency,
      providerTransactionId: session.providerTransactionId,
      paymentSessionId: session.paymentSessionId,
      paymentUrl: session.paymentUrl,
    });

    this.auditService.logSessionCreated(order.orderNumber, transaction.id, dto.provider);
    return this.toSessionResponse(order.orderNumber, transaction);
  }

  async getPaymentStatus(orderNumber: string): Promise<PaymentStatusResponseDto> {
    const order = await this.prisma.order.findUnique({ where: { orderNumber } });
    if (!order) {
      throw new NotFoundException(`Order "${orderNumber}" not found`);
    }

    // Most-recent transaction for this order.
    const transaction = await this.prisma.transaction.findFirst({
      where: { orderId: order.id },
      orderBy: { createdAt: 'desc' },
    });

    const dto = new PaymentStatusResponseDto();
    dto.orderNumber = order.orderNumber;
    dto.orderStatus = order.status;
    dto.paymentStatus = transaction?.status ?? null;
    dto.provider = transaction?.provider ?? null;
    dto.amountUzs = transaction?.amountUzs ?? null;
    dto.currency = order.currency;
    return dto;
  }

  // ─── mapper ────────────────────────────────────────────────────────────────

  private toSessionResponse(orderNumber: string, txn: any): PaymentSessionResponseDto {
    const dto = new PaymentSessionResponseDto();
    dto.orderNumber = orderNumber;
    dto.provider = txn.provider;
    dto.paymentSessionId = txn.paymentSessionId ?? '';
    dto.providerTransactionId = txn.providerTransactionId ?? '';
    dto.amountUzs = txn.amountUzs;
    dto.currency = txn.currency ?? 'UZS';
    dto.status = txn.status;
    dto.paymentUrl = txn.paymentUrl ?? '';
    return dto;
  }
}
