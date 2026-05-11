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

/**
 * Real delivery provider foundation.
 *
 * This provider is a safe architectural shell — it reports itself as disabled
 * unless TELEGRAM_REAL_DELIVERY_ENABLED=true and an official provider is
 * configured via TELEGRAM_STARS_PROVIDER / TELEGRAM_PREMIUM_PROVIDER.
 *
 * When official Telegram/Fragment/business delivery credentials are available,
 * implement the actual API calls by extending this class or wiring in an
 * official adapter. Never use browser automation, scraping, or unofficial APIs.
 */
@Injectable()
export class RealTelegramDeliveryProvider implements IStarsDeliveryProvider, IPremiumDeliveryProvider {
  private readonly logger = new Logger(RealTelegramDeliveryProvider.name);

  constructor(private readonly config: ConfigService) {}

  getProviderName(): string {
    return 'RealTelegramDeliveryProvider';
  }

  getCapabilities(): DeliveryProviderCapability {
    const starsProvider = this.config.get<string>('telegram.starsProvider', '');
    const premiumProvider = this.config.get<string>('telegram.premiumProvider', '');
    const enabled = this.isEnabled();
    return {
      canDeliverStars: enabled && !!starsProvider,
      canDeliverPremium: enabled && !!premiumProvider,
      supportsRecipientValidation: false,
      supportsReconciliation: false,
      maxStarsPerDelivery: null,
      supportedPremiumMonths: [1, 3, 6, 12],
      rateLimitPerMinute: this.config.get<number>('telegram.deliveryRateLimitPerMinute', 30),
    };
  }

  async validateRecipient(telegramId: string): Promise<RecipientValidationResult> {
    this.ensureEnabled();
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
    this.ensureEnabled();

    const starsProvider = this.config.get<string>('telegram.starsProvider', '');
    if (!starsProvider) {
      return this.disabledResult(input.recipientTelegramId, 'STARS', input.quantity, undefined);
    }

    // Official Telegram Stars delivery API adapter goes here.
    // Configure via TELEGRAM_STARS_PROVIDER once official credentials are obtained.
    this.logger.warn(
      `RealTelegramDeliveryProvider: TELEGRAM_STARS_PROVIDER="${starsProvider}" is set but no adapter is implemented. ` +
      `Implement an official adapter in this method.`,
    );

    return {
      success: false,
      provider: this.getProviderName(),
      recipient: input.recipientTelegramId,
      productType: 'STARS',
      quantity: input.quantity,
      errorCode: DeliveryErrorCode.PROVIDER_UNAVAILABLE,
      errorMessage: `Stars provider "${starsProvider}" is configured but not yet implemented. Contact support.`,
      retryable: false,
    };
  }

  async deliverPremium(input: PremiumDeliveryInput): Promise<DeliveryProviderResult> {
    this.ensureEnabled();

    const premiumProvider = this.config.get<string>('telegram.premiumProvider', '');
    if (!premiumProvider) {
      return this.disabledResult(input.recipientTelegramId, 'PREMIUM', undefined, input.premiumMonths);
    }

    this.logger.warn(
      `RealTelegramDeliveryProvider: TELEGRAM_PREMIUM_PROVIDER="${premiumProvider}" is set but no adapter is implemented.`,
    );

    return {
      success: false,
      provider: this.getProviderName(),
      recipient: input.recipientTelegramId,
      productType: 'PREMIUM',
      premiumMonths: input.premiumMonths,
      errorCode: DeliveryErrorCode.PROVIDER_UNAVAILABLE,
      errorMessage: `Premium provider "${premiumProvider}" is configured but not yet implemented. Contact support.`,
      retryable: false,
    };
  }

  async getHealth(): Promise<{ healthy: boolean; latencyMs?: number; error?: string; checkedAt: Date }> {
    if (!this.isEnabled()) {
      return {
        healthy: false,
        checkedAt: new Date(),
        error: 'Real delivery is disabled (TELEGRAM_REAL_DELIVERY_ENABLED is not true)',
      };
    }
    return {
      healthy: false,
      checkedAt: new Date(),
      error: 'Real delivery provider not yet implemented. Configure official credentials.',
    };
  }

  async reconcileDelivery(_input: ReconcileDeliveryInput): Promise<ReconcileDeliveryResult> {
    this.ensureEnabled();
    return {
      status: 'UNKNOWN',
      externalDeliveryId: _input.externalDeliveryId,
      rawSafeMetadata: { reason: 'Reconciliation not yet implemented for real provider' },
    };
  }

  // ─── private helpers ───────────────────────────────────────────────────────

  private isEnabled(): boolean {
    return this.config.get<boolean>('telegram.realDeliveryEnabled', false);
  }

  private ensureEnabled(): void {
    if (!this.isEnabled()) {
      throw new Error(
        'PROVIDER_DISABLED: Real Telegram delivery is disabled. Set TELEGRAM_REAL_DELIVERY_ENABLED=true to enable.',
      );
    }
  }

  private disabledResult(
    recipient: string,
    productType: 'STARS' | 'PREMIUM',
    quantity?: number,
    premiumMonths?: number,
  ): DeliveryProviderResult {
    return {
      success: false,
      provider: this.getProviderName(),
      recipient,
      productType,
      quantity,
      premiumMonths,
      errorCode: DeliveryErrorCode.PROVIDER_DISABLED,
      errorMessage: 'Real delivery provider is disabled or not configured.',
      retryable: false,
    };
  }
}
