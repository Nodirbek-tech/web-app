import { Injectable, Logger } from '@nestjs/common';
import { DeliveryAttemptStatus, DeliveryProductType, Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { DeliveryProviderResult } from '../interfaces/delivery-provider-result.interface';

export interface CreateDeliveryAttemptInput {
  orderId: string;
  fulfillmentLogId?: string;
  provider: string;
  productType: DeliveryProductType;
  recipientTelegramId: string;
  recipientUsername?: string;
  quantity?: number;
  premiumMonths?: number;
  attemptNumber: number;
  maxRetries: number;
  idempotencyKey: string;
}

@Injectable()
export class DeliveryAttemptService {
  private readonly logger = new Logger(DeliveryAttemptService.name);

  constructor(private readonly prisma: PrismaService) {}

  async createAttempt(input: CreateDeliveryAttemptInput) {
    return this.prisma.deliveryAttempt.create({
      data: {
        orderId: input.orderId,
        fulfillmentLogId: input.fulfillmentLogId,
        provider: input.provider,
        productType: input.productType,
        recipientTelegramId: input.recipientTelegramId,
        recipientUsername: input.recipientUsername,
        quantity: input.quantity,
        premiumMonths: input.premiumMonths,
        status: DeliveryAttemptStatus.QUEUED,
        attemptNumber: input.attemptNumber,
        maxRetries: input.maxRetries,
        idempotencyKey: input.idempotencyKey,
      },
    });
  }

  async markValidating(id: string) {
    return this.prisma.deliveryAttempt.update({
      where: { id },
      data: { status: DeliveryAttemptStatus.VALIDATING_RECIPIENT },
    });
  }

  async markDelivering(id: string) {
    return this.prisma.deliveryAttempt.update({
      where: { id },
      data: {
        status: DeliveryAttemptStatus.DELIVERING,
        startedAt: new Date(),
      },
    });
  }

  async markDelivered(id: string, result: DeliveryProviderResult, durationMs: number) {
    return this.prisma.deliveryAttempt.update({
      where: { id },
      data: {
        status: DeliveryAttemptStatus.DELIVERED,
        completedAt: new Date(),
        durationMs,
        externalDeliveryId: result.externalDeliveryId,
        providerStatus: result.providerStatus,
        rawSafeMetadata: result.rawSafeMetadata as Prisma.InputJsonValue | undefined,
      },
    });
  }

  async markFailed(
    id: string,
    result: DeliveryProviderResult,
    durationMs: number,
    nextRetryAt?: Date,
  ) {
    const isFinal = !result.retryable;
    const status = isFinal
      ? DeliveryAttemptStatus.FAILED_FINAL
      : DeliveryAttemptStatus.FAILED_RETRYABLE;

    return this.prisma.deliveryAttempt.update({
      where: { id },
      data: {
        status,
        completedAt: new Date(),
        durationMs,
        errorCode: result.errorCode,
        errorMessage: result.errorMessage,
        retryable: result.retryable,
        nextRetryAt,
      },
    });
  }

  async markManualReview(id: string, reason: string) {
    return this.prisma.deliveryAttempt.update({
      where: { id },
      data: {
        status: DeliveryAttemptStatus.MANUAL_REVIEW_REQUIRED,
        errorMessage: reason,
        retryable: false,
      },
    });
  }

  async markReconciliationRequired(id: string, reason: string) {
    return this.prisma.deliveryAttempt.update({
      where: { id },
      data: {
        status: DeliveryAttemptStatus.RECONCILIATION_REQUIRED,
        errorMessage: reason,
      },
    });
  }

  async findByOrderId(orderId: string) {
    return this.prisma.deliveryAttempt.findMany({
      where: { orderId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findStuckAttempts(olderThanMs: number) {
    const cutoff = new Date(Date.now() - olderThanMs);
    return this.prisma.deliveryAttempt.findMany({
      where: {
        status: {
          in: [
            DeliveryAttemptStatus.DELIVERING,
            DeliveryAttemptStatus.DELIVERY_PENDING_CONFIRMATION,
          ],
        },
        startedAt: { lt: cutoff },
      },
      include: { order: { select: { orderNumber: true } } },
    });
  }

  async findByIdempotencyKey(key: string) {
    return this.prisma.deliveryAttempt.findUnique({ where: { idempotencyKey: key } });
  }
}
