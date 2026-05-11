export enum DeliveryErrorCode {
  RECIPIENT_INVALID = 'RECIPIENT_INVALID',
  PROVIDER_DISABLED = 'PROVIDER_DISABLED',
  PROVIDER_UNAVAILABLE = 'PROVIDER_UNAVAILABLE',
  RATE_LIMITED = 'RATE_LIMITED',
  TIMEOUT = 'TIMEOUT',
  INSUFFICIENT_BALANCE = 'INSUFFICIENT_BALANCE',
  DUPLICATE_DELIVERY = 'DUPLICATE_DELIVERY',
  PREMIUM_NOT_SUPPORTED = 'PREMIUM_NOT_SUPPORTED',
  STARS_NOT_SUPPORTED = 'STARS_NOT_SUPPORTED',
  UNKNOWN_PROVIDER_ERROR = 'UNKNOWN_PROVIDER_ERROR',
  RECONCILIATION_REQUIRED = 'RECONCILIATION_REQUIRED',
}

export interface DeliveryProviderResult {
  success: boolean;
  provider: string;
  externalDeliveryId?: string;
  providerStatus?: string;
  recipient: string;
  productType: 'STARS' | 'PREMIUM';
  quantity?: number;
  premiumMonths?: number;
  rawSafeMetadata?: Record<string, unknown>;
  errorCode?: DeliveryErrorCode;
  errorMessage?: string;
  retryable: boolean;
  deliveredAt?: Date;
}

export interface RecipientValidationResult {
  valid: boolean;
  normalizedTelegramId: string;
  username?: string;
  errorCode?: DeliveryErrorCode;
  errorMessage?: string;
}

export interface ReconcileDeliveryInput {
  orderId: string;
  externalDeliveryId: string;
  provider: string;
}

export interface ReconcileDeliveryResult {
  status: 'DELIVERED' | 'PENDING' | 'FAILED' | 'UNKNOWN';
  externalDeliveryId: string;
  rawSafeMetadata?: Record<string, unknown>;
}
