import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DeliveryProviderType } from '../../enums/delivery-provider-type.enum';
import { DeliveryResultStatus } from '../../enums/delivery-result-status.enum';
import { ProviderHealthStatus } from '../../enums/provider-health-status.enum';
import {
  IDeliveryProvider,
  DeliveryProviderInfo,
  DeliveryProviderHealth,
  DeliveryProviderCapabilities,
  DeliveryValidationResult,
  DeliveryResult,
  NormalizedProviderError,
} from '../../interfaces/delivery-provider.interface';
import { StarsDeliveryRequest } from '../../interfaces/stars-delivery.interface';
import { PremiumDeliveryRequest } from '../../interfaces/premium-delivery.interface';
import { loadTelegramRealConfig } from './telegram-real.config';
import { TelegramRealProviderConfig } from './telegram-real.types';

@Injectable()
export class TelegramRealDeliveryProvider implements IDeliveryProvider {
  private readonly logger = new Logger(TelegramRealDeliveryProvider.name);
  private readonly cfg: TelegramRealProviderConfig;

  constructor(private readonly config: ConfigService) {
    this.cfg = loadTelegramRealConfig(config);
    if (this.cfg.enabled) {
      this.logger.log(
        `[TELEGRAM_REAL] provider registered — dryRun=${this.cfg.dryRun} supportsStars=${this.cfg.supportsStars} supportsPremium=${this.cfg.supportsPremium}`,
      );
    } else {
      this.logger.log('[TELEGRAM_REAL] provider registered (disabled — diagnostics only)');
    }
  }

  getProviderInfo(): DeliveryProviderInfo {
    return {
      type: DeliveryProviderType.TELEGRAM_REAL,
      name: this.cfg.providerName,
      version: 'foundation',
      enabled: this.cfg.enabled,
      description: this.cfg.enabled
        ? this.cfg.dryRun
          ? 'Telegram real provider (dry-run foundation mode — real delivery not implemented in Phase 22B)'
          : 'Telegram real provider (enabled — real delivery execution not implemented until Phase 22C/22D)'
        : 'Telegram real provider (disabled — set TELEGRAM_REAL_PROVIDER_ENABLED=true to enable)',
    };
  }

  getCapabilities(): DeliveryProviderCapabilities {
    return {
      supportsStars: this.cfg.supportsStars,
      supportsPremium: this.cfg.supportsPremium,
      maxStarsPerDelivery: this.cfg.maxStarsPerDelivery,
      supportedPremiumMonths: this.cfg.supportsPremium ? [1, 3, 6, 12] : [],
      supportsValidation: true,
    };
  }

  async getHealthStatus(): Promise<DeliveryProviderHealth> {
    if (!this.cfg.enabled) {
      return {
        status: ProviderHealthStatus.DISABLED,
        checkedAt: new Date(),
        message:
          'Telegram real provider is disabled. Set TELEGRAM_REAL_PROVIDER_ENABLED=true to enable.',
      };
    }

    if (this.cfg.dryRun) {
      return {
        status: ProviderHealthStatus.WARNING,
        checkedAt: new Date(),
        message:
          'Telegram real provider is in dry-run foundation mode (Phase 22B). ' +
          'Real delivery execution is not implemented yet. ' +
          'Set TELEGRAM_REAL_DRY_RUN=false only when real session layer is ready in Phase 22C/22D.',
      };
    }

    return {
      status: ProviderHealthStatus.WARNING,
      checkedAt: new Date(),
      message:
        'Telegram real provider is enabled but real delivery execution is not implemented until Phase 22C/22D. ' +
        'No real network calls will be made.',
    };
  }

  supportsStarsDelivery(): boolean {
    return this.cfg.enabled && this.cfg.supportsStars;
  }

  supportsPremiumDelivery(): boolean {
    return this.cfg.enabled && this.cfg.supportsPremium;
  }

  async validateDeliveryRequest(input: {
    orderId: string;
    telegramUserId: string;
    productType: string;
  }): Promise<DeliveryValidationResult> {
    if (!input.orderId?.trim()) {
      return { valid: false, errorCode: 'ORDER_INVALID', errorMessage: 'orderId is required' };
    }
    if (!input.telegramUserId?.trim()) {
      return {
        valid: false,
        errorCode: 'RECIPIENT_INVALID',
        errorMessage: 'telegramUserId is required',
      };
    }
    if (input.productType === 'PREMIUM' && !this.cfg.supportsPremium) {
      return {
        valid: false,
        errorCode: 'PREMIUM_NOT_SUPPORTED',
        errorMessage:
          'Premium delivery is not supported by this provider (TELEGRAM_REAL_SUPPORTS_PREMIUM=false)',
      };
    }
    return { valid: true };
  }

  async deliverStars(request: StarsDeliveryRequest): Promise<DeliveryResult> {
    if (!this.cfg.enabled) {
      this.logger.warn(
        `[TELEGRAM_REAL] deliverStars called but provider is disabled order=${request.orderId}`,
      );
      return {
        success: false,
        status: DeliveryResultStatus.PROVIDER_UNAVAILABLE,
        providerType: DeliveryProviderType.TELEGRAM_REAL,
        retryable: false,
        errorCode: 'PROVIDER_DISABLED',
        errorMessage:
          'Telegram real provider is disabled. Enable with TELEGRAM_REAL_PROVIDER_ENABLED=true.',
      };
    }

    if (request.quantity <= 0) {
      return {
        success: false,
        status: DeliveryResultStatus.VALIDATION_FAILED,
        providerType: DeliveryProviderType.TELEGRAM_REAL,
        retryable: false,
        errorCode: 'QUANTITY_INVALID',
        errorMessage: 'Stars quantity must be greater than 0',
      };
    }

    if (request.quantity > this.cfg.maxStarsPerDelivery) {
      return {
        success: false,
        status: DeliveryResultStatus.VALIDATION_FAILED,
        providerType: DeliveryProviderType.TELEGRAM_REAL,
        retryable: false,
        errorCode: 'QUANTITY_EXCEEDS_LIMIT',
        errorMessage: `Stars quantity ${request.quantity} exceeds maximum allowed ${this.cfg.maxStarsPerDelivery}`,
      };
    }

    if (this.cfg.dryRun) {
      this.logger.warn(
        `[TELEGRAM_REAL] deliverStars dry-run intercept order=${request.orderId} qty=${request.quantity}`,
      );
      return {
        success: false,
        status: DeliveryResultStatus.PROVIDER_UNAVAILABLE,
        providerType: DeliveryProviderType.TELEGRAM_REAL,
        retryable: false,
        errorCode: 'DRY_RUN_MODE',
        errorMessage:
          'Telegram real provider is configured in dry-run foundation mode. ' +
          'Real delivery is not implemented in Phase 22B.',
        warnings: ['dry-run mode active — no real delivery was attempted'],
      };
    }

    // Enabled, dryRun=false — still not implemented until Phase 22C/22D
    this.logger.warn(
      `[TELEGRAM_REAL] deliverStars execution not implemented order=${request.orderId} qty=${request.quantity}`,
    );
    return {
      success: false,
      status: DeliveryResultStatus.PROVIDER_UNAVAILABLE,
      providerType: DeliveryProviderType.TELEGRAM_REAL,
      retryable: false,
      errorCode: 'NOT_IMPLEMENTED',
      errorMessage:
        'Real Telegram delivery execution is not implemented until Phase 22C/22D.',
      warnings: ['provider foundation only — real execution not available'],
    };
  }

  async deliverPremium(request: PremiumDeliveryRequest): Promise<DeliveryResult> {
    if (!this.cfg.supportsPremium) {
      this.logger.warn(
        `[TELEGRAM_REAL] deliverPremium called but premium not supported order=${request.orderId}`,
      );
      return {
        success: false,
        status: DeliveryResultStatus.VALIDATION_FAILED,
        providerType: DeliveryProviderType.TELEGRAM_REAL,
        retryable: false,
        errorCode: 'PREMIUM_NOT_SUPPORTED',
        errorMessage:
          'Premium delivery is not supported by this provider (TELEGRAM_REAL_SUPPORTS_PREMIUM=false)',
      };
    }

    if (!this.cfg.enabled) {
      return {
        success: false,
        status: DeliveryResultStatus.PROVIDER_UNAVAILABLE,
        providerType: DeliveryProviderType.TELEGRAM_REAL,
        retryable: false,
        errorCode: 'PROVIDER_DISABLED',
        errorMessage: 'Telegram real provider is disabled.',
      };
    }

    // Even if enabled and supportsPremium=true, execution not implemented yet
    this.logger.warn(
      `[TELEGRAM_REAL] deliverPremium execution not implemented order=${request.orderId}`,
    );
    return {
      success: false,
      status: DeliveryResultStatus.PROVIDER_UNAVAILABLE,
      providerType: DeliveryProviderType.TELEGRAM_REAL,
      retryable: false,
      errorCode: 'NOT_IMPLEMENTED',
      errorMessage:
        'Real Telegram Premium delivery is not implemented until Phase 22C/22D.',
      warnings: ['provider foundation only — real execution not available'],
    };
  }

  normalizeError(error: unknown): NormalizedProviderError {
    const message = error instanceof Error ? error.message : String(error);
    return {
      errorCode: 'TELEGRAM_REAL_UNEXPECTED_ERROR',
      errorMessage: `[TELEGRAM_REAL] Unexpected provider error: ${message}`,
      retryable: false,
    };
  }
}
