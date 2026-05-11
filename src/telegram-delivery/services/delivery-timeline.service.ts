import { Injectable } from '@nestjs/common';
import { DeliveryActorType, DeliveryEventType } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

export interface CreateDeliveryEventInput {
  orderId: string;
  deliveryAttemptId?: string;
  type: DeliveryEventType;
  message: string;
  metadata?: Record<string, unknown>;
  actorType?: DeliveryActorType;
  actorId?: string;
}

@Injectable()
export class DeliveryTimelineService {
  constructor(private readonly prisma: PrismaService) {}

  async logEvent(input: CreateDeliveryEventInput) {
    return this.prisma.deliveryEvent.create({
      data: {
        orderId: input.orderId,
        deliveryAttemptId: input.deliveryAttemptId,
        type: input.type,
        message: input.message,
        metadata: input.metadata as any,
        actorType: input.actorType ?? DeliveryActorType.SYSTEM,
        actorId: input.actorId,
      },
    });
  }

  async getTimeline(orderId: string) {
    return this.prisma.deliveryEvent.findMany({
      where: { orderId },
      orderBy: { createdAt: 'asc' },
      include: {
        deliveryAttempt: {
          select: {
            id: true,
            attemptNumber: true,
            provider: true,
            status: true,
          },
        },
      },
    });
  }
}
