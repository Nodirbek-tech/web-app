import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { RealtimeEventBusService } from './realtime-event-bus.service';
import { RealtimeEvent, RealtimeEventType, RealtimeScope } from './realtime.types';

@Injectable()
export class RealtimeService {
  private readonly logger = new Logger(RealtimeService.name);

  constructor(private readonly bus: RealtimeEventBusService) {}

  publishOrderStatusChanged(params: {
    orderNumber: string;
    orderId: string;
    status: string;
    telegramId?: string;
    payload?: Record<string, unknown>;
  }): void {
    this.emit({
      id: randomUUID(),
      type: RealtimeEventType.ORDER_STATUS_CHANGED,
      scope: 'BOTH',
      orderNumber: params.orderNumber,
      telegramId: params.telegramId,
      payload: {
        orderId: params.orderId,
        orderNumber: params.orderNumber,
        status: params.status,
        ...params.payload,
      },
      createdAt: new Date().toISOString(),
    });
    this.logger.log(
      `[RT] ORDER_STATUS_CHANGED orderNumber=${params.orderNumber} status=${params.status}`,
    );
  }

  publishPaymentStatusChanged(params: {
    transactionId: string;
    orderId: string;
    orderNumber: string;
    status: string;
    provider: string;
    isFailed?: boolean;
  }): void {
    const type = params.isFailed
      ? RealtimeEventType.FAILED_PAYMENT_CREATED
      : RealtimeEventType.PAYMENT_STATUS_CHANGED;

    this.emit({
      id: randomUUID(),
      type,
      scope: 'BOTH',
      orderNumber: params.orderNumber,
      payload: {
        transactionId: params.transactionId,
        orderId: params.orderId,
        orderNumber: params.orderNumber,
        status: params.status,
        provider: params.provider,
      },
      createdAt: new Date().toISOString(),
    });
    this.logger.log(
      `[RT] PAYMENT_STATUS_CHANGED orderNumber=${params.orderNumber} status=${params.status} provider=${params.provider}`,
    );
  }

  publishFulfillmentStatusChanged(params: {
    fulfillmentId: string;
    orderId: string;
    orderNumber: string;
    status: string;
    type: string;
    attemptNumber: number;
    maxAttempts: number;
    isFailed?: boolean;
  }): void {
    const eventType = params.isFailed
      ? RealtimeEventType.FAILED_FULFILLMENT_CREATED
      : RealtimeEventType.FULFILLMENT_STATUS_CHANGED;

    this.emit({
      id: randomUUID(),
      type: eventType,
      scope: 'BOTH',
      orderNumber: params.orderNumber,
      payload: {
        fulfillmentId: params.fulfillmentId,
        orderId: params.orderId,
        orderNumber: params.orderNumber,
        status: params.status,
        type: params.type,
        attemptNumber: params.attemptNumber,
        maxAttempts: params.maxAttempts,
      },
      createdAt: new Date().toISOString(),
    });
    this.logger.log(
      `[RT] FULFILLMENT_STATUS_CHANGED orderNumber=${params.orderNumber} status=${params.status} attempt=${params.attemptNumber}/${params.maxAttempts}`,
    );
  }

  publishAdminStatsUpdated(): void {
    this.emit({
      id: randomUUID(),
      type: RealtimeEventType.ADMIN_STATS_UPDATED,
      scope: 'ADMIN',
      payload: { updatedAt: new Date().toISOString() },
      createdAt: new Date().toISOString(),
    });
  }

  publishTelegramBalanceUpdated(payload: Record<string, unknown>): void {
    this.emit({
      id: randomUUID(),
      type: RealtimeEventType.TELEGRAM_BALANCE_UPDATED,
      scope: 'ADMIN',
      payload,
      createdAt: new Date().toISOString(),
    });
  }

  publishReferralInviteTracked(params: {
    inviterTelegramId: string;
    invitedTelegramId: string;
    referralCode: string;
  }): void {
    this.emit({
      id: randomUUID(),
      type: RealtimeEventType.REFERRAL_INVITE_TRACKED,
      scope: 'USER',
      telegramId: params.inviterTelegramId,
      payload: params,
      createdAt: new Date().toISOString(),
    });
  }

  publishReferralRewardIssued(params: {
    inviterTelegramId: string;
    rewardStars: number;
    totalEarnedStars: number;
    orderId: string;
  }): void {
    this.emit({
      id: randomUUID(),
      type: RealtimeEventType.REFERRAL_REWARD_ISSUED,
      scope: 'USER',
      telegramId: params.inviterTelegramId,
      payload: params,
      createdAt: new Date().toISOString(),
    });
  }

  publishAdminReferralRewardIssued(params: {
    inviterTelegramId: string;
    invitedTelegramId: string;
    rewardStars: number;
    orderId: string;
  }): void {
    this.emit({
      id: randomUUID(),
      type: RealtimeEventType.ADMIN_REFERRAL_REWARD_ISSUED,
      scope: 'ADMIN',
      payload: params,
      createdAt: new Date().toISOString(),
    });
  }

  publishAdminReferralFraudFlagged(params: {
    severity: string;
    reason: string;
    inviterTelegramId?: string;
  }): void {
    this.emit({
      id: randomUUID(),
      type: RealtimeEventType.ADMIN_REFERRAL_FRAUD_FLAGGED,
      scope: 'ADMIN',
      payload: params,
      createdAt: new Date().toISOString(),
    });
  }

  publishAdminReferralStatsUpdated(): void {
    this.emit({
      id: randomUUID(),
      type: RealtimeEventType.ADMIN_REFERRAL_STATS_UPDATED,
      scope: 'ADMIN',
      payload: { updatedAt: new Date().toISOString() },
      createdAt: new Date().toISOString(),
    });
  }

  publishDeliveryStatusChanged(params: {
    orderId: string;
    orderNumber: string;
    telegramId?: string;
    deliveryAttemptId?: string;
    status: string;
    provider: string;
    attemptNumber: number;
    productType: string;
    errorCode?: string;
    retryable?: boolean;
    isAdmin?: boolean;
  }): void {
    const statusMap: Record<string, RealtimeEventType> = {
      QUEUED: RealtimeEventType.DELIVERY_QUEUED,
      VALIDATING_RECIPIENT: RealtimeEventType.DELIVERY_VALIDATING,
      DELIVERING: RealtimeEventType.DELIVERY_DELIVERING,
      DELIVERY_PENDING_CONFIRMATION: RealtimeEventType.DELIVERY_PENDING_CONFIRMATION,
      DELIVERED: RealtimeEventType.DELIVERY_DELIVERED,
      FAILED_RETRYABLE: RealtimeEventType.DELIVERY_FAILED_RETRYABLE,
      FAILED_FINAL: RealtimeEventType.DELIVERY_FAILED_FINAL,
      RECONCILIATION_REQUIRED: RealtimeEventType.DELIVERY_RECONCILIATION_REQUIRED,
      MANUAL_REVIEW_REQUIRED: RealtimeEventType.DELIVERY_MANUAL_REVIEW_REQUIRED,
    };
    const eventType = statusMap[params.status] ?? RealtimeEventType.DELIVERY_DELIVERING;
    const scope: RealtimeScope = params.isAdmin ? 'ADMIN' : 'BOTH';

    this.emit({
      id: randomUUID(),
      type: eventType,
      scope,
      orderNumber: params.orderNumber,
      telegramId: params.telegramId,
      payload: {
        orderId: params.orderId,
        orderNumber: params.orderNumber,
        deliveryAttemptId: params.deliveryAttemptId,
        status: params.status,
        provider: params.provider,
        attemptNumber: params.attemptNumber,
        productType: params.productType,
        errorCode: params.errorCode,
        retryable: params.retryable,
      },
      createdAt: new Date().toISOString(),
    });
  }

  publishInventoryAlert(params: {
    alertId: string;
    accountId?: string;
    accountName?: string;
    alertType: string;
    severity: string;
    title: string;
    currentValue?: number;
    threshold?: number;
  }): void {
    const type =
      params.severity === 'CRITICAL'
        ? RealtimeEventType.INVENTORY_CRITICAL_BALANCE
        : RealtimeEventType.INVENTORY_LOW_BALANCE;
    this.emit({
      id: randomUUID(),
      type,
      scope: 'ADMIN',
      payload: { ...params, detectedAt: new Date().toISOString() },
      createdAt: new Date().toISOString(),
    });
    this.logger.warn(
      `[RT] ${type} account=${params.accountName ?? params.accountId} severity=${params.severity} value=${params.currentValue}`,
    );
  }

  publishProviderHealthChanged(params: { provider: string; healthy: boolean; error?: string }): void {
    this.emit({
      id: randomUUID(),
      type: RealtimeEventType.PROVIDER_HEALTH_CHANGED,
      scope: 'ADMIN',
      payload: { ...params, changedAt: new Date().toISOString() },
      createdAt: new Date().toISOString(),
    });
  }

  private emit(event: RealtimeEvent): void {
    try {
      this.bus.emit(event);
    } catch (err) {
      this.logger.error(`Failed to emit realtime event type=${event.type}: ${(err as Error).message}`);
    }
  }
}
