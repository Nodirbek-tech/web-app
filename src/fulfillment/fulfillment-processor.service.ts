import { Injectable, Logger } from '@nestjs/common';
import {
  DeliveryActorType,
  DeliveryEventType,
  DeliveryProductType,
  FulfillmentLog,
  FulfillmentType,
  OrderStatus,
} from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { TelegramService } from '../telegram/telegram.service';
import { FulfillmentRetryService } from './fulfillment-retry.service';
import { RealtimeService } from '../realtime/realtime.service';
import { ReferralRewardEngineService } from '../referrals/services/referral-reward-engine.service';
import { ReferralQueueProducer } from '../queue/producers/referral-queue.producer';
import { DeliveryAttemptService } from '../telegram-delivery/services/delivery-attempt.service';
import { DeliveryTimelineService } from '../telegram-delivery/services/delivery-timeline.service';
import { InventoryReservationService } from '../inventory/inventory-reservation.service';

@Injectable()
export class FulfillmentProcessorService {
  private readonly logger = new Logger(FulfillmentProcessorService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly telegramService: TelegramService,
    private readonly retryService: FulfillmentRetryService,
    private readonly realtime: RealtimeService,
    private readonly referralRewardEngine: ReferralRewardEngineService,
    private readonly referralQueueProducer: ReferralQueueProducer,
    private readonly deliveryAttemptService: DeliveryAttemptService,
    private readonly deliveryTimelineService: DeliveryTimelineService,
    private readonly inventoryReservation: InventoryReservationService,
  ) {}

  async processLog(log: FulfillmentLog): Promise<void> {
    await this.prisma.fulfillmentLog.update({
      where: { id: log.id },
      data: { status: 'PROCESSING', startedAt: new Date() },
    });

    // Create delivery attempt record for audit trail
    const productType = log.type === FulfillmentType.TELEGRAM_STARS
      ? DeliveryProductType.STARS
      : DeliveryProductType.PREMIUM;
    const idempotencyKey = `fulfillment_${log.id}_attempt_${log.attemptNumber}`;

    const order = await this.prisma.order.findUnique({
      where: { id: log.orderId },
      select: { orderNumber: true },
    });

    let deliveryAttempt: Awaited<ReturnType<DeliveryAttemptService['createAttempt']>> | null = null;
    try {
      deliveryAttempt = await this.deliveryAttemptService.createAttempt({
        orderId: log.orderId,
        fulfillmentLogId: log.id,
        provider: log.provider,
        productType,
        recipientTelegramId: log.telegramUserId ?? '',
        quantity: log.quantity ?? undefined,
        premiumMonths: log.premiumMonths ?? undefined,
        attemptNumber: log.attemptNumber,
        maxRetries: log.maxAttempts,
        idempotencyKey,
      });

      await this.deliveryTimelineService.logEvent({
        orderId: log.orderId,
        deliveryAttemptId: deliveryAttempt.id,
        type: DeliveryEventType.QUEUED,
        message: `Delivery attempt ${log.attemptNumber} queued`,
        metadata: { provider: log.provider, productType },
        actorType: DeliveryActorType.SYSTEM,
      });
    } catch (err) {
      // Delivery attempt tracking is non-critical — never block fulfillment
      this.logger.warn(`Failed to create delivery attempt record: ${(err as Error).message}`);
    }

    const startedAt = Date.now();

    try {
      if (deliveryAttempt) {
        await this.deliveryAttemptService.markDelivering(deliveryAttempt.id);
        await this.deliveryTimelineService.logEvent({
          orderId: log.orderId,
          deliveryAttemptId: deliveryAttempt.id,
          type: DeliveryEventType.DELIVERY_STARTED,
          message: `Delivery started via ${log.provider}`,
          actorType: DeliveryActorType.SYSTEM,
        });
      }

      const result =
        log.type === FulfillmentType.TELEGRAM_STARS
          ? await this.telegramService.sendStars({
              telegramUserId: log.telegramUserId!,
              quantity: log.quantity!,
            })
          : await this.telegramService.sendPremium({
              telegramUserId: log.telegramUserId!,
              premiumMonths: log.premiumMonths!,
            });

      const durationMs = Date.now() - startedAt;

      if (result.success) {
        await this.handleSuccess(log, result.providerRequestId, result.providerResponseId, result.providerPayload);

        if (deliveryAttempt) {
          await this.deliveryAttemptService.markDelivered(
            deliveryAttempt.id,
            {
              success: true,
              provider: log.provider,
              recipient: log.telegramUserId ?? '',
              productType: productType === DeliveryProductType.STARS ? 'STARS' : 'PREMIUM',
              externalDeliveryId: result.providerResponseId,
              providerStatus: 'DELIVERED',
              retryable: false,
              deliveredAt: new Date(),
            },
            durationMs,
          );
          await this.deliveryTimelineService.logEvent({
            orderId: log.orderId,
            deliveryAttemptId: deliveryAttempt.id,
            type: DeliveryEventType.DELIVERY_CONFIRMED,
            message: `Delivery confirmed by ${log.provider}`,
            metadata: { durationMs },
            actorType: DeliveryActorType.PROVIDER,
          });

          if (order) {
            this.realtime.publishDeliveryStatusChanged({
              orderId: log.orderId,
              orderNumber: order.orderNumber,
              telegramId: log.telegramUserId ?? undefined,
              deliveryAttemptId: deliveryAttempt.id,
              status: 'DELIVERED',
              provider: log.provider,
              attemptNumber: log.attemptNumber,
              productType: productType === DeliveryProductType.STARS ? 'STARS' : 'PREMIUM',
            });
          }
        }
      } else {
        await this.handleFailure(log, result.code, result.message, result.retryable);

        if (deliveryAttempt) {
          await this.deliveryAttemptService.markFailed(
            deliveryAttempt.id,
            {
              success: false,
              provider: log.provider,
              recipient: log.telegramUserId ?? '',
              productType: productType === DeliveryProductType.STARS ? 'STARS' : 'PREMIUM',
              errorCode: result.code as any,
              errorMessage: result.message,
              retryable: result.retryable ?? false,
            },
            durationMs,
          );
          await this.deliveryTimelineService.logEvent({
            orderId: log.orderId,
            deliveryAttemptId: deliveryAttempt.id,
            type: DeliveryEventType.DELIVERY_FAILED,
            message: `Delivery failed: ${result.code ?? 'unknown'}`,
            metadata: { errorCode: result.code, retryable: result.retryable, durationMs },
            actorType: DeliveryActorType.PROVIDER,
          });
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const durationMs = Date.now() - startedAt;
      await this.handleFailure(log, 'UNEXPECTED_ERROR', message, true);

      if (deliveryAttempt) {
        try {
          await this.deliveryAttemptService.markFailed(
            deliveryAttempt.id,
            {
              success: false,
              provider: log.provider,
              recipient: log.telegramUserId ?? '',
              productType: productType === DeliveryProductType.STARS ? 'STARS' : 'PREMIUM',
              errorCode: 'UNEXPECTED_ERROR' as any,
              errorMessage: message,
              retryable: true,
            },
            durationMs,
          );
        } catch { /* non-critical */ }
      }
    }
  }

  // ─── private helpers ───────────────────────────────────────────────────────

  private async handleSuccess(
    log: FulfillmentLog,
    providerRequestId?: string,
    providerResponseId?: string,
    providerPayload?: Record<string, unknown>,
  ): Promise<void> {
    const now = new Date();

    const [, order] = await this.prisma.$transaction([
      this.prisma.fulfillmentLog.update({
        where: { id: log.id },
        data: {
          status: 'SUCCESS',
          completedAt: now,
          providerRequestId,
          providerResponseId,
          providerPayload: providerPayload as any,
        },
      }),
      this.prisma.order.update({
        where: { id: log.orderId },
        data: { status: OrderStatus.COMPLETED, fulfilledAt: now },
        select: { orderNumber: true },
      }),
    ]);

    this.logger.log(`Fulfillment SUCCESS: orderId=${log.orderId} attempt=${log.attemptNumber}`);

    // Phase 18B: RESERVED → DELIVERED
    try {
      await this.inventoryReservation.markDelivered(log.orderId);
    } catch (err) {
      this.logger.error(`[18B] markDelivered failed for order ${log.orderId}: ${(err as Error).message}`);
    }

    this.realtime.publishFulfillmentStatusChanged({
      fulfillmentId: log.id,
      orderId: log.orderId,
      orderNumber: order.orderNumber,
      status: 'SUCCESS',
      type: log.type,
      attemptNumber: log.attemptNumber,
      maxAttempts: log.maxAttempts,
    });
    this.realtime.publishOrderStatusChanged({
      orderNumber: order.orderNumber,
      orderId: log.orderId,
      status: OrderStatus.COMPLETED,
    });
    this.realtime.publishAdminStatsUpdated();

    await this.telegramService.checkAndAlertLowBalance();

    // Enqueue referral reward; fall back to direct call if Redis is unavailable
    const referralOrderId = log.orderId;
    setImmediate(async () => {
      try {
        await this.referralQueueProducer.enqueueReferralRewardJob(referralOrderId);
      } catch {
        this.logger.warn(
          `Referral queue enqueue failed for order ${referralOrderId} — falling back to direct referral reward`,
        );
        this.referralRewardEngine.processCompletedOrder(referralOrderId).catch((e) =>
          this.logger.error(`Referral reward direct fallback error: ${(e as Error).message}`),
        );
      }
    });
  }

  private async handleFailure(
    log: FulfillmentLog,
    errorCode?: string,
    errorMessage?: string,
    retryable = true,
  ): Promise<void> {
    await this.prisma.fulfillmentLog.update({
      where: { id: log.id },
      data: { status: 'FAILED', failedAt: new Date(), errorCode, errorMessage },
    });

    this.logger.warn(
      `Fulfillment FAILED: orderId=${log.orderId} attempt=${log.attemptNumber}/${log.maxAttempts} code=${errorCode} retryable=${retryable}`,
    );

    // Only auto-retry if provider says it's retryable AND we have attempts left
    if (retryable && this.retryService.canRetry(log)) {
      const retryLog = await this.retryService.createRetryLog(log);
      this.logger.log(`Scheduling retry attempt ${retryLog.attemptNumber} for orderId=${log.orderId}`);
      setTimeout(() => {
        this.processLog(retryLog).catch((err) =>
          this.logger.error(`Retry attempt ${retryLog.attemptNumber} threw: ${err?.message}`),
        );
      }, 5_000);
      return;
    }

    // Final failure — update order and create admin notification
    const failedReason =
      errorCode === 'REAL_STARS_DELIVERY_NOT_ENABLED' ||
      errorCode === 'REAL_PREMIUM_DELIVERY_NOT_ENABLED'
        ? `Real Telegram delivery is not enabled in Phase 5 (${errorCode})`
        : (errorMessage ?? 'Fulfillment failed after max retries');

    const order = await this.prisma.order.update({
      where: { id: log.orderId },
      data: { status: OrderStatus.FAILED, failedReason },
      select: { orderNumber: true },
    });

    await this.prisma.notification.create({
      data: {
        type: 'ORDER_FAILED',
        title: 'Order Fulfillment Failed',
        message: `Order ${log.orderId} fulfillment failed: ${failedReason}`,
        metadata: { orderId: log.orderId, errorCode, errorMessage, retryable },
      },
    });

    // Phase 18B: RESERVED → RELEASED on terminal failure
    try {
      await this.inventoryReservation.releaseReservation(log.orderId, failedReason);
    } catch (err) {
      this.logger.error(`[18B] releaseReservation failed for order ${log.orderId}: ${(err as Error).message}`);
    }

    this.realtime.publishFulfillmentStatusChanged({
      fulfillmentId: log.id,
      orderId: log.orderId,
      orderNumber: order.orderNumber,
      status: 'FAILED',
      type: log.type,
      attemptNumber: log.attemptNumber,
      maxAttempts: log.maxAttempts,
      isFailed: true,
    });
    this.realtime.publishOrderStatusChanged({
      orderNumber: order.orderNumber,
      orderId: log.orderId,
      status: OrderStatus.FAILED,
    });
    this.realtime.publishAdminStatsUpdated();
  }
}
