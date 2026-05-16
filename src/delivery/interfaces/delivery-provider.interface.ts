import { DeliveryProviderType } from '../enums/delivery-provider-type.enum';
import { DeliveryResultStatus } from '../enums/delivery-result-status.enum';
import { ProviderHealthStatus } from '../enums/provider-health-status.enum';
import { StarsDeliveryRequest } from './stars-delivery.interface';
import { PremiumDeliveryRequest } from './premium-delivery.interface';

export interface DeliveryProviderInfo {
  type: DeliveryProviderType;
  name: string;
  version: string;
  enabled: boolean;
  description?: string;
}

export interface DeliveryProviderHealth {
  status: ProviderHealthStatus;
  checkedAt: Date;
  latencyMs?: number;
  message?: string;
}

export interface DeliveryProviderCapabilities {
  supportsStars: boolean;
  supportsPremium: boolean;
  maxStarsPerDelivery: number | null;
  supportedPremiumMonths: number[];
  supportsValidation: boolean;
  rateLimitPerMinute?: number;
}

export interface DeliveryValidationResult {
  valid: boolean;
  errorCode?: string;
  errorMessage?: string;
}

export interface NormalizedProviderError {
  errorCode: string;
  errorMessage: string;
  retryable: boolean;
}

export interface DeliveryResult {
  success: boolean;
  status: DeliveryResultStatus;
  providerType: DeliveryProviderType;
  providerReferenceId?: string;
  retryable: boolean;
  errorCode?: string;
  errorMessage?: string;
  rawResponse?: Record<string, unknown>;
  warnings?: string[];
}

export interface IDeliveryProvider {
  getProviderInfo(): DeliveryProviderInfo;
  getCapabilities(): DeliveryProviderCapabilities;
  getHealthStatus(): Promise<DeliveryProviderHealth>;
  supportsStarsDelivery(): boolean;
  supportsPremiumDelivery(): boolean;
  validateDeliveryRequest(input: {
    orderId: string;
    telegramUserId: string;
    productType: string;
  }): Promise<DeliveryValidationResult>;
  deliverStars(request: StarsDeliveryRequest): Promise<DeliveryResult>;
  deliverPremium(request: PremiumDeliveryRequest): Promise<DeliveryResult>;
  normalizeError(error: unknown): NormalizedProviderError;
}
