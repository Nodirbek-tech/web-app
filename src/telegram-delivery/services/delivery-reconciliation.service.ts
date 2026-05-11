import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DeliveryAttemptStatus, DeliveryEventType } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { DeliveryAttemptService } from './delivery-attempt.service';
import { DeliveryTimelineService } from './delivery-timeline.service';
import { TelegramDeliveryProviderFactory } from '../factories/telegram-delivery-provider.factory';
import { RealtimeService } from '../../realtime/realtime.service';

@Injectable()
export class DeliveryReconciliationService {
  private readonly logger = new Logger(DeliveryReconciliationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly attemptService: DeliveryAttemptService,
    private readonly timelineService: DeliveryTimelineService,
    private readonly factory: TelegramDeliveryProviderFactory,
    private readonly realtime: RealtimeService,
    private readonly config: ConfigService,
  ) {}

  async reconcileOrder(orderId: string, adminId?: string): Promise<Record<string, unknown>> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: { orderNumber: true, id: true },
    });
    if (!order) throw new Error(`Order not found: ${orderId}`);

    const attempts = await this.prisma.deliveryAttempt.findMany({
      where: {
        orderId,
        status: {
          in: [
            DeliveryAttemptStatus.DELIVERING,
            DeliveryAttemptStatus.DELIVERY_PENDING_CONFIRMATION,
            DeliveryAttemptStatus.RECONCILIATION_REQUIRED,
          ],
        },
      },
    });

    if (attempts.length === 0) {
      return { orderId, orderNumber: order.orderNumber, message: 'No attempts require reconciliation', reconciled: 0 };
    }

    let reconciledCount = 0;

    for (const attempt of attempts) {
      await this.timelineService.logEvent({
        orderId,
        deliveryAttemptId: attempt.id,
        type: DeliveryEventType.RECONCILIATION_STARTED,
        message: `Reconciliation started for attempt ${attempt.attemptNumber}`,
        actorType: adminId ? 'ADMIN' : 'SYSTEM',
        actorId: adminId,
      });

      if (!attempt.externalDeliveryId) {
        await this.attemptService.markReconciliationRequired(attempt.id, 'No external delivery ID — cannot reconcile');
        continue;
      }

      try {
        const starsProvider = this.factory.getStarsProvider();
        const result = await starsProvider.reconcileDelivery({
          orderId,
          externalDeliveryId: attempt.externalDeliveryId,
          provider: attempt.provider,
        });

        await this.prisma.deliveryAttempt.update({
          where: { id: attempt.id },
          data: {
            status:
              result.status === 'DELIVERED'
                ? DeliveryAttemptStatus.DELIVERED
                : result.status === 'FAILED'
                ? DeliveryAttemptStatus.FAILED_FINAL
                : DeliveryAttemptStatus.RECONCILIATION_REQUIRED,
            providerStatus: result.status,
            rawSafeMetadata: result.rawSafeMetadata as any,
          },
        });

        await this.timelineService.logEvent({
          orderId,
          deliveryAttemptId: attempt.id,
          type: DeliveryEventType.RECONCILIATION_COMPLETED,
          message: `Reconciliation result: ${result.status}`,
          metadata: { reconciliationStatus: result.status },
          actorType: 'SYSTEM',
        });

        reconciledCount++;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        this.logger.warn(`Reconciliation failed for attempt ${attempt.id}: ${msg}`);
        await this.attemptService.markReconciliationRequired(attempt.id, `Reconciliation error: ${msg}`);
      }
    }

    this.realtime.publishAdminStatsUpdated();

    return {
      orderId,
      orderNumber: order.orderNumber,
      attemptsFound: attempts.length,
      reconciled: reconciledCount,
    };
  }

  async findStuckDeliveries(): Promise<unknown[]> {
    const timeoutMs = this.config.get<number>('telegram.deliveryTimeoutMs', 30_000);
    return this.attemptService.findStuckAttempts(timeoutMs);
  }
}
