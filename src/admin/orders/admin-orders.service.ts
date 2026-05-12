import { Injectable, NotFoundException } from '@nestjs/common';
import { OrderStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { OrderStatusService } from '../../orders/services/order-status.service';
import { RealtimeService } from '../../realtime/realtime.service';
import { AdminOrdersQueryDto } from './dto/admin-orders-query.dto';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';

const USER_SELECT = {
  id: true,
  telegramId: true,
  firstName: true,
  lastName: true,
  username: true,
} as const;

const PRODUCT_SELECT = {
  id: true,
  type: true,
  title: true,
  priceUzs: true,
} as const;

@Injectable()
export class AdminOrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orderStatusService: OrderStatusService,
    private readonly realtime: RealtimeService,
  ) {}

  async findAll(query: AdminOrdersQueryDto) {
    const { page = 1, limit = 20, status, search } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.OrderWhereInput = {};

    if (status) {
      where.status = status;
    }

    if (search) {
      where.OR = [
        { orderNumber: { contains: search, mode: 'insensitive' } },
        { user: { telegramId: { contains: search, mode: 'insensitive' } } },
        { user: { username: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const [orders, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: USER_SELECT },
          product: { select: PRODUCT_SELECT },
        },
      }),
      this.prisma.order.count({ where }),
    ]);

    return {
      data: orders,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: {
        user: true,
        product: true,
        transactions: true,
        fulfillmentLogs: true,
        inventoryReservation: {
          select: {
            id: true,
            status: true,
            quantity: true,
            reason: true,
            inventoryAccountId: true,
            createdAt: true,
          },
        },
      },
    });
    if (!order) {
      throw new NotFoundException(`Order with id "${id}" not found`);
    }
    return order;
  }

  async updateStatus(id: string, dto: UpdateOrderStatusDto) {
    const order = await this.prisma.order.findUnique({ where: { id } });
    if (!order) {
      throw new NotFoundException(`Order with id "${id}" not found`);
    }

    this.orderStatusService.assertCanTransition(order.status, dto.status);

    const updateData: Prisma.OrderUpdateInput = { status: dto.status };

    if (dto.reason) {
      updateData.failedReason = dto.reason;
    }

    if (dto.status === OrderStatus.PAID) {
      updateData.paidAt = new Date();
    }

    if (dto.status === OrderStatus.COMPLETED) {
      updateData.fulfilledAt = new Date();
    }

    const updated = await this.prisma.order.update({
      where: { id },
      data: updateData,
      include: {
        user: { select: USER_SELECT },
        product: { select: PRODUCT_SELECT },
      },
    });

    this.realtime.publishOrderStatusChanged({
      orderNumber: updated.orderNumber,
      orderId: updated.id,
      status: dto.status,
      telegramId: updated.user?.telegramId ?? undefined,
    });
    this.realtime.publishAdminStatsUpdated();

    return updated;
  }
}
