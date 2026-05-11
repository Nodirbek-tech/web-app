import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { FulfillmentListQueryDto } from '../dto/fulfillment-list-query.dto';
import { FulfillmentResponseDto } from '../dto/fulfillment-response.dto';
import { RetryFulfillmentResponseDto } from '../dto/retry-fulfillment-response.dto';
import { FulfillmentService } from '../fulfillment.service';
import { DeliveryAttemptService } from '../../telegram-delivery/services/delivery-attempt.service';
import { DeliveryTimelineService } from '../../telegram-delivery/services/delivery-timeline.service';

@Injectable()
export class AdminFulfillmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly fulfillmentService: FulfillmentService,
    private readonly deliveryAttemptService: DeliveryAttemptService,
    private readonly deliveryTimelineService: DeliveryTimelineService,
  ) {}

  async findAll(query: FulfillmentListQueryDto) {
    const { status, type, orderId, page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;

    const where = {
      ...(status ? { status } : {}),
      ...(type ? { type } : {}),
      ...(orderId ? { orderId } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.fulfillmentLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.fulfillmentLog.count({ where }),
    ]);

    return {
      items: items.map(FulfillmentResponseDto.from),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(id: string): Promise<FulfillmentResponseDto> {
    const log = await this.prisma.fulfillmentLog.findUniqueOrThrow({ where: { id } });
    return FulfillmentResponseDto.from(log);
  }

  async retryOrder(orderId: string): Promise<RetryFulfillmentResponseDto> {
    const log = await this.fulfillmentService.retryFulfillment(orderId);
    return {
      message: 'Fulfillment retry enqueued',
      fulfillmentLog: FulfillmentResponseDto.from(log),
    };
  }

  async getDiagnostics(orderId: string) {
    const [order, fulfillmentLogs, deliveryAttempts, timeline] = await Promise.all([
      this.prisma.order.findUniqueOrThrow({
        where: { id: orderId },
        select: { id: true, orderNumber: true, status: true, failedReason: true, createdAt: true, fulfilledAt: true },
      }),
      this.prisma.fulfillmentLog.findMany({
        where: { orderId },
        orderBy: { createdAt: 'asc' },
      }),
      this.deliveryAttemptService.findByOrderId(orderId),
      this.deliveryTimelineService.getTimeline(orderId),
    ]);
    return {
      order,
      fulfillmentLogs: fulfillmentLogs.map(FulfillmentResponseDto.from),
      deliveryAttempts,
      timeline,
    };
  }

  async getDeliveryAttempts(orderId: string) {
    return this.deliveryAttemptService.findByOrderId(orderId);
  }

  async getDeliveryTimeline(orderId: string) {
    return this.deliveryTimelineService.getTimeline(orderId);
  }
}
