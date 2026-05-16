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

@Injectable()
export class MockDeliveryProvider implements IDeliveryProvider {
  private readonly logger = new Logger(MockDeliveryProvider.name);
  private mockBalance: number;

  constructor(private readonly config: ConfigService) {
    this.mockBalance = this.config.get<number>('telegram.mockStarsBalance', 10000);
  }

  getProviderInfo(): DeliveryProviderInfo {
    return {
      type: DeliveryProviderType.MOCK,
      name: 'MockDeliveryProvider',
      version: '1.0.0',
      enabled: true,
      description: 'Simulated delivery provider for development and testing',
    };
  }

  getCapabilities(): DeliveryProviderCapabilities {
    return {
      supportsStars: true,
      supportsPremium: true,
      maxStarsPerDelivery: null,
      supportedPremiumMonths: [1, 3, 6, 12],
      supportsValidation: true,
      rateLimitPerMinute: 1000,
    };
  }

  async getHealthStatus(): Promise<DeliveryProviderHealth> {
    return {
      status: ProviderHealthStatus.HEALTHY,
      checkedAt: new Date(),
      latencyMs: 1,
      message: 'Mock provider always healthy',
    };
  }

  supportsStarsDelivery(): boolean {
    return true;
  }

  supportsPremiumDelivery(): boolean {
    return true;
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
      return { valid: false, errorCode: 'RECIPIENT_INVALID', errorMessage: 'telegramUserId is required' };
    }
    return { valid: true };
  }

  async deliverStars(request: StarsDeliveryRequest): Promise<DeliveryResult> {
    if (this.config.get<boolean>('telegram.mockForceFailure', false)) {
      this.logger.warn(`[MOCK] deliverStars forced failure order=${request.orderId}`);
      return {
        success: false,
        status: DeliveryResultStatus.FAILED,
        providerType: DeliveryProviderType.MOCK,
        retryable: false,
        errorCode: 'MOCK_FORCED_FAILURE',
        errorMessage: 'Mock forced failure',
      };
    }

    if (this.mockBalance < request.quantity) {
      this.logger.warn(
        `[MOCK] deliverStars insufficient balance: have=${this.mockBalance} need=${request.quantity}`,
      );
      return {
        success: false,
        status: DeliveryResultStatus.FAILED,
        providerType: DeliveryProviderType.MOCK,
        retryable: false,
        errorCode: 'INSUFFICIENT_BALANCE',
        errorMessage: `Insufficient mock balance: have ${this.mockBalance}, need ${request.quantity}`,
      };
    }

    this.mockBalance -= request.quantity;
    const externalId = `mock_stars_${Date.now()}_${request.idempotencyKey.slice(-8)}`;
    this.logger.log(
      `[MOCK] deliverStars: ${request.quantity} stars → ${request.telegramUserId} order=${request.orderId}`,
    );

    return {
      success: true,
      status: DeliveryResultStatus.SUCCESS,
      providerType: DeliveryProviderType.MOCK,
      providerReferenceId: externalId,
      retryable: false,
      rawResponse: {
        externalId,
        remainingMockBalance: this.mockBalance,
        simulatedAt: new Date().toISOString(),
      },
    };
  }

  async deliverPremium(request: PremiumDeliveryRequest): Promise<DeliveryResult> {
    if (this.config.get<boolean>('telegram.mockForceFailure', false)) {
      this.logger.warn(`[MOCK] deliverPremium forced failure order=${request.orderId}`);
      return {
        success: false,
        status: DeliveryResultStatus.FAILED,
        providerType: DeliveryProviderType.MOCK,
        retryable: false,
        errorCode: 'MOCK_FORCED_FAILURE',
        errorMessage: 'Mock forced failure',
      };
    }

    const externalId = `mock_premium_${Date.now()}_${request.idempotencyKey.slice(-8)}`;
    this.logger.log(
      `[MOCK] deliverPremium: ${request.premiumMonths}mo → ${request.telegramUserId} order=${request.orderId}`,
    );

    return {
      success: true,
      status: DeliveryResultStatus.SUCCESS,
      providerType: DeliveryProviderType.MOCK,
      providerReferenceId: externalId,
      retryable: false,
      rawResponse: {
        externalId,
        simulatedAt: new Date().toISOString(),
      },
    };
  }

  normalizeError(error: unknown): NormalizedProviderError {
    const message = error instanceof Error ? error.message : String(error);
    return {
      errorCode: 'MOCK_UNEXPECTED_ERROR',
      errorMessage: message,
      retryable: true,
    };
  }
}
