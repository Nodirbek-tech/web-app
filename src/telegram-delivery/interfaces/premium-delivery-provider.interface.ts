import { DeliveryProviderCapability } from './delivery-provider-capability.interface';
import {
  DeliveryProviderResult,
  RecipientValidationResult,
  ReconcileDeliveryInput,
  ReconcileDeliveryResult,
} from './delivery-provider-result.interface';

export interface PremiumDeliveryInput {
  orderId: string;
  orderNumber: string;
  recipientTelegramId: string;
  premiumMonths: number;
  idempotencyKey: string;
}

export interface IPremiumDeliveryProvider {
  getProviderName(): string;
  getCapabilities(): DeliveryProviderCapability;
  validateRecipient(telegramId: string): Promise<RecipientValidationResult>;
  deliverPremium(input: PremiumDeliveryInput): Promise<DeliveryProviderResult>;
  getHealth(): Promise<{ healthy: boolean; latencyMs?: number; error?: string; checkedAt: Date }>;
  reconcileDelivery(input: ReconcileDeliveryInput): Promise<ReconcileDeliveryResult>;
}
