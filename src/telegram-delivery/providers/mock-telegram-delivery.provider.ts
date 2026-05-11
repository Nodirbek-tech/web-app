import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DeliveryProviderCapability } from '../interfaces/delivery-provider-capability.interface';
import {
  DeliveryErrorCode,
  DeliveryProviderResult,
  RecipientValidationResult,
  ReconcileDeliveryInput,
  ReconcileDeliveryResult,
} from '../interfaces/delivery-provider-result.interface';
import { IStarsDeliveryProvider, StarsDeliveryInput } from '../interfaces/stars-delivery-provider.interface';
import { IPremiumDeliveryProvider, PremiumDeliveryInput } from '../interfaces/premium-delivery-provider.interface';

@Injectable()
export class MockTelegramDeliveryProvider implements IStarsDeliveryProvider, IPremiumDeliveryProvider {
  private readonly logger = new Logger(MockTelegramDeliveryProvider.name);
  private mockBalance: number;

  constructor(private readonly config: ConfigService) {
    this.mockBalance = this.config.get<number>('telegram.mockStarsBalance', 10000);
  }

  getProviderName(): string {
    return 'MockTelegramDeliveryProvider';
  }

  getCapabilities(): DeliveryProviderCapability {
    return {
      canDeliverStars: true,
      canDeliverPremium: true,
      supportsRecipientValidation: true,
      supportsReconciliation: true,
      maxStarsPerDelivery: null,
      supportedPremiumMonths: [1, 3, 6, 12],
      rateLimitPerMinute: 1000,
    };
  }

  async validateRecipient(telegramId: string): Promise<RecipientValidationResult> {
    if (!telegramId || telegramId.trim() === '') {
      return {
        valid: false,
        normalizedTelegramId: telegramId,
        errorCode: DeliveryErrorCode.RECIPIENT_INVALID,
        errorMessage: 'Telegram ID is required',
      };
    }
    return { valid: true, normalizedTelegramId: telegramId.trim() };
  }

  async deliverStars(input: StarsDeliveryInput): Promise<DeliveryProviderResult> {
    const forceFailure = this.config.get<boolean>('telegram.mockForceFailure', false);
    if (forceFailure) {
      return {
        success: false,
        provider: this.getProviderName(),
        recipient: input.recipientTelegramId,
        productType: 'STARS',
        quantity: input.quantity,
        errorCode: DeliveryErrorCode.UNKNOWN_PROVIDER_ERROR,
        errorMessage: 'Mock forced failure',
        retryable: false,
      };
    }

    if (this.mockBalance < input.quantity) {
      return {
        success: false,
        provider: this.getProviderName(),
        recipient: input.recipientTelegramId,
        productType: 'STARS',
        quantity: input.quantity,
        errorCode: DeliveryErrorCode.INSUFFICIENT_BALANCE,
        errorMessage: `Insufficient mock balance: have ${this.mockBalance}, need ${input.quantity}`,
        retryable: false,
      };
    }

    this.mockBalance -= input.quantity;
    const ts = Date.now();
    const externalId = `mock_stars_${ts}_${input.idempotencyKey.slice(-8)}`;

    this.logger.log(
      `[MOCK] deliverStars: ${input.quantity} stars → ${input.recipientTelegramId} (order=${input.orderId})`,
    );

    return {
      success: true,
      provider: this.getProviderName(),
      externalDeliveryId: externalId,
      providerStatus: 'DELIVERED',
      recipient: input.recipientTelegramId,
      productType: 'STARS',
      quantity: input.quantity,
      retryable: false,
      deliveredAt: new Date(),
      rawSafeMetadata: {
        externalId,
        remainingMockBalance: this.mockBalance,
        simulatedAt: new Date().toISOString(),
      },
    };
  }

  async deliverPremium(input: PremiumDeliveryInput): Promise<DeliveryProviderResult> {
    const forceFailure = this.config.get<boolean>('telegram.mockForceFailure', false);
    if (forceFailure) {
      return {
        success: false,
        provider: this.getProviderName(),
        recipient: input.recipientTelegramId,
        productType: 'PREMIUM',
        premiumMonths: input.premiumMonths,
        errorCode: DeliveryErrorCode.UNKNOWN_PROVIDER_ERROR,
        errorMessage: 'Mock forced failure',
        retryable: false,
      };
    }

    const ts = Date.now();
    const externalId = `mock_premium_${ts}_${input.idempotencyKey.slice(-8)}`;

    this.logger.log(
      `[MOCK] deliverPremium: ${input.premiumMonths}mo → ${input.recipientTelegramId} (order=${input.orderId})`,
    );

    return {
      success: true,
      provider: this.getProviderName(),
      externalDeliveryId: externalId,
      providerStatus: 'DELIVERED',
      recipient: input.recipientTelegramId,
      productType: 'PREMIUM',
      premiumMonths: input.premiumMonths,
      retryable: false,
      deliveredAt: new Date(),
      rawSafeMetadata: {
        externalId,
        simulatedAt: new Date().toISOString(),
      },
    };
  }

  async getHealth(): Promise<{ healthy: boolean; latencyMs?: number; error?: string; checkedAt: Date }> {
    return { healthy: true, latencyMs: 1, checkedAt: new Date() };
  }

  async reconcileDelivery(input: ReconcileDeliveryInput): Promise<ReconcileDeliveryResult> {
    // Mock always reports delivered for known external IDs
    if (input.externalDeliveryId.startsWith('mock_')) {
      return {
        status: 'DELIVERED',
        externalDeliveryId: input.externalDeliveryId,
        rawSafeMetadata: { reconciled: true, mock: true },
      };
    }
    return { status: 'UNKNOWN', externalDeliveryId: input.externalDeliveryId };
  }
}
