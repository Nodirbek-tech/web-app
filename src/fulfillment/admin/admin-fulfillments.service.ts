import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { FulfillmentListQueryDto } from '../dto/fulfillment-list-query.dto';
import { FulfillmentResponseDto } from '../dto/fulfillment-response.dto';
import { RetryFulfillmentResponseDto } from '../dto/retry-fulfillment-response.dto';
import { FulfillmentService } from '../fulfillment.service';

@Injectable()
export class AdminFulfillmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly fulfillmentService: FulfillmentService,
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
}
