import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { OrderProductSummaryDto, OrderResponseDto } from './dto/order-response.dto';
import { OrderStatusResponseDto } from './dto/order-status-response.dto';
import { OrderNumberService } from './services/order-number.service';

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orderNumberService: OrderNumberService,
  ) {}

  async create(dto: CreateOrderDto): Promise<OrderResponseDto> {
    // Idempotency: return existing order if key already used
    if (dto.idempotencyKey) {
      const existing = await this.prisma.order.findUnique({
        where: { idempotencyKey: dto.idempotencyKey },
        include: { product: true },
      });
      if (existing) {
        return this.toOrderResponse(existing);
      }
    }

    const product = await this.prisma.product.findFirst({
      where: { id: dto.productId, isActive: true },
    });
    if (!product) {
      throw new NotFoundException('Product not found or is no longer available');
    }

    // Upsert Telegram user: create on first visit, update profile on return
    const user = await this.prisma.user.upsert({
      where: { telegramId: dto.telegramId },
      create: {
        telegramId: dto.telegramId,
        firstName: dto.firstName ?? null,
        lastName: dto.lastName ?? null,
        username: dto.username ?? null,
      },
      update: {
        ...(dto.firstName !== undefined && { firstName: dto.firstName }),
        ...(dto.lastName !== undefined && { lastName: dto.lastName }),
        ...(dto.username !== undefined && { username: dto.username }),
      },
    });

    const totalAmountUzs = product.priceUzs * dto.quantity;
    const orderNumber = await this.orderNumberService.generate();

    try {
      const order = await this.prisma.order.create({
        data: {
          orderNumber,
          user: { connect: { id: user.id } },
          product: { connect: { id: product.id } },
          quantity: dto.quantity,
          totalAmountUzs,
          currency: 'UZS',
          ...(dto.idempotencyKey ? { idempotencyKey: dto.idempotencyKey } : {}),
        },
        include: { product: true },
      });
      return this.toOrderResponse(order);
    } catch (err: any) {
      // P2002 = unique constraint violation (race condition on orderNumber or idempotencyKey)
      if (err?.code === 'P2002') {
        throw new ConflictException(
          'Order could not be created due to a conflict. Please retry.',
        );
      }
      throw err;
    }
  }

  async findByTelegramId(telegramId: string, limit = 20): Promise<OrderStatusResponseDto[]> {
    const user = await this.prisma.user.findUnique({ where: { telegramId } });
    if (!user) return [];

    const orders = await this.prisma.order.findMany({
      where: { userId: user.id },
      include: { product: true },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    return orders.map((o) => this.toOrderStatusResponse(o));
  }

  async findByOrderNumber(orderNumber: string): Promise<OrderStatusResponseDto> {
    const order = await this.prisma.order.findUnique({
      where: { orderNumber },
      include: { product: true },
    });
    if (!order) {
      throw new NotFoundException(`Order ${orderNumber} not found`);
    }
    return this.toOrderStatusResponse(order);
  }

  private toOrderResponse(order: any): OrderResponseDto {
    const dto = new OrderResponseDto();
    dto.id = order.id;
    dto.orderNumber = order.orderNumber;
    dto.status = order.status;
    dto.product = this.toProductSummary(order.product);
    dto.quantity = order.quantity;
    dto.totalAmountUzs = order.totalAmountUzs;
    dto.currency = order.currency ?? 'UZS';
    dto.createdAt = order.createdAt;
    return dto;
  }

  private toOrderStatusResponse(order: any): OrderStatusResponseDto {
    const dto = new OrderStatusResponseDto();
    dto.orderNumber = order.orderNumber;
    dto.status = order.status;
    dto.productName = order.product.title;
    dto.productType = order.product.type;
    dto.quantity = order.quantity;
    dto.totalAmountUzs = order.totalAmountUzs;
    dto.currency = order.currency ?? 'UZS';
    dto.createdAt = order.createdAt;
    dto.updatedAt = order.updatedAt;
    return dto;
  }

  private toProductSummary(product: any): OrderProductSummaryDto {
    const summary = new OrderProductSummaryDto();
    summary.id = product.id;
    summary.type = product.type;
    summary.name = product.title;
    summary.priceUzs = product.priceUzs;
    return summary;
  }
}
