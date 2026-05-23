import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { FulfillmentStatus, FulfillmentType, OrderStatus, ProductType } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { FulfillmentProcessorService } from './fulfillment-processor.service';
import { RealtimeService } from '../realtime/realtime.service';
import { InventoryReservationService } from '../inventory/inventory-reservation.service';

@Injectable()
export class FulfillmentService {
  private readonly logger = new Logger(FulfillmentService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly processor: FulfillmentProcessorService,
    private readonly realtime: RealtimeService,
    private readonly inventoryReservation: InventoryReservationService,
  ) {}

  async enqueueOrderFulfillment(orderId: string): Promise<void> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { product: true, user: true },
    });

    if (!order) {
      this.logger.error(`enqueueOrderFulfillment: order not found: ${orderId}`);
      return;
    }

    if (!order.product) {
      this.logger.error(`enqueueOrderFulfillment: order ${orderId} has no product`);
      return;
    }

    if (order.status !== OrderStatus.PAID) {
      this.logger.warn(`enqueueOrderFulfillment: order ${orderId} is ${order.status}, expected PAID — skipping`);
      return;
    }

    const existingActive = await this.prisma.fulfillmentLog.findFirst({
      where: {
        orderId,
        status: { in: [FulfillmentStatus.PENDING, FulfillmentStatus.PROCESSING, FulfillmentStatus.SUCCESS] },
      },
    });

    if (existingActive) {
      this.logger.warn(`enqueueOrderFulfillment: active fulfillment already exists for order ${orderId} — skipping`);
      return;
    }

    const telegramUserId = order.user.telegramId;
    if (!telegramUserId) {
      this.logger.error(`enqueueOrderFulfillment: user has no telegramId for order ${orderId}`);
      await this.prisma.order.update({
        where: { id: orderId },
        data: { status: OrderStatus.FAILED, failedReason: 'User has no Telegram ID' },
      });
      return;
    }

    // ── Phase 18A: Reserve inventory before moving to FULFILLING ──────────────
    const reservation = await this.inventoryReservation.reserveForPaidOrder(orderId);
    if (!reservation.success) {
      this.logger.warn(
        `enqueueOrderFulfillment: inventory reservation failed for order ${orderId} — moving to REFUND_REQUIRED: ${reservation.reason}`,
      );
      await this.prisma.order.update({
        where: { id: orderId },
        data: {
          status: OrderStatus.REFUND_REQUIRED,
          failedReason: `Inventory reservation failed: ${reservation.reason}`,
        },
      });
      this.realtime.publishOrderStatusChanged({
        orderNumber: order.orderNumber,
        orderId,
        status: OrderStatus.REFUND_REQUIRED,
        telegramId: telegramUserId,
        payload: { inventoryFailureReason: reservation.reason },
      });
      return;
    }
    if (reservation.skipped) {
      this.logger.log(
        `enqueueOrderFulfillment: inventory reservation skipped for order ${orderId} — ${reservation.reason ?? 'idempotent'}`,
      );
    }
    // ─────────────────────────────────────────────────────────────────────────

    await this.prisma.order.update({
      where: { id: orderId },
      data: { status: OrderStatus.FULFILLING },
    });

    this.realtime.publishOrderStatusChanged({
      orderNumber: order.orderNumber,
      orderId,
      status: OrderStatus.FULFILLING,
      telegramId: telegramUserId,
    });

    const type =
      order.product.type === ProductType.TELEGRAM_STARS
        ? FulfillmentType.TELEGRAM_STARS
        : FulfillmentType.TELEGRAM_PREMIUM;

    const log = await this.prisma.fulfillmentLog.create({
      data: {
        orderId,
        type,
        status: FulfillmentStatus.PENDING,
        telegramUserId,
        quantity: order.product.type === ProductType.TELEGRAM_STARS ? (order.product.amount ?? order.quantity) : null,
        premiumMonths:
          order.product.type === ProductType.TELEGRAM_PREMIUM ? order.product.durationMonths : null,
        attemptNumber: 1,
        maxAttempts: 3,
        provider: 'MOCK',
      },
    });

    this.logger.log(`Created FulfillmentLog ${log.id} for order ${orderId}`);
    await this.processor.processLog(log);
  }

  async retryFulfillment(orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { product: true, user: true },
    });

    if (!order) {
      throw new NotFoundException(`Order ${orderId} not found`);
    }

    if (!order.product) {
      throw new NotFoundException(`Order ${orderId} has no product`);
    }

    if (order.status !== OrderStatus.FAILED) {
      throw new BadRequestException(
        `Order ${orderId} is not in FAILED status (current: ${order.status})`,
      );
    }

    const telegramUserId = order.user.telegramId;
    if (!telegramUserId) {
      throw new BadRequestException('User has no Telegram ID');
    }

    const type =
      order.product.type === ProductType.TELEGRAM_STARS
        ? FulfillmentType.TELEGRAM_STARS
        : FulfillmentType.TELEGRAM_PREMIUM;

    await this.prisma.order.update({
      where: { id: orderId },
      data: { status: OrderStatus.FULFILLING, failedReason: null },
    });

    this.realtime.publishOrderStatusChanged({
      orderNumber: order.orderNumber,
      orderId,
      status: OrderStatus.FULFILLING,
      telegramId: telegramUserId,
    });

    const log = await this.prisma.fulfillmentLog.create({
      data: {
        orderId,
        type,
        status: FulfillmentStatus.PENDING,
        telegramUserId,
        quantity: order.product.type === ProductType.TELEGRAM_STARS ? (order.product.amount ?? order.quantity) : null,
        premiumMonths:
          order.product.type === ProductType.TELEGRAM_PREMIUM ? order.product.durationMonths : null,
        attemptNumber: 1,
        maxAttempts: 3,
        provider: 'MOCK',
      },
    });

    setImmediate(() => {
      this.processor.processLog(log).catch((err) =>
        this.logger.error(`Admin retry threw for order ${orderId}: ${err?.message}`),
      );
    });

    return log;
  }
}
