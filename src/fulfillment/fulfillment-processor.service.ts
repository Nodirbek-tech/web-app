import { Injectable, Logger } from '@nestjs/common';
import { FulfillmentLog, FulfillmentType, OrderStatus } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { TelegramService } from '../telegram/telegram.service';
import { FulfillmentRetryService } from './fulfillment-retry.service';
import { RealtimeService } from '../realtime/realtime.service';
import { ReferralRewardEngineService } from '../referrals/services/referral-reward-engine.service';

@Injectable()
export class FulfillmentProcessorService {
  private readonly logger = new Logger(FulfillmentProcessorService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly telegramService: TelegramService,
    private readonly retryService: FulfillmentRetryService,
    private readonly realtime: RealtimeService,
    private readonly referralRewardEngine: ReferralRewardEngineService,
  ) {}

  async processLog(log: FulfillmentLog): Promise<void> {
    await this.prisma.fulfillmentLog.update({
      where: { id: log.id },
      data: { status: 'PROCESSING', startedAt: new Date() },
    });

    try {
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

      if (result.success) {
        await this.handleSuccess(log, result.providerRequestId, result.providerResponseId, result.providerPayload);
      } else {
        // retryable comes from the provider response; false disables auto-retry regardless of attempt count
        await this.handleFailure(log, result.code, result.message, result.retryable);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await this.handleFailure(log, 'UNEXPECTED_ERROR', message, true);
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

    // Trigger referral reward engine (non-blocking, idempotent)
    this.referralRewardEngine.processCompletedOrder(log.orderId).catch((err) =>
      this.logger.error(`Referral reward engine error: ${(err as Error).message}`),
    );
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
