import { DeliveryProviderCapability } from './delivery-provider-capability.interface';
import {
  DeliveryProviderResult,
  RecipientValidationResult,
  ReconcileDeliveryInput,
  ReconcileDeliveryResult,
} from './delivery-provider-result.interface';

export interface StarsDeliveryInput {
  orderId: string;
  orderNumber: string;
  recipientTelegramId: string;
  quantity: number;
  idempotencyKey: string;
}

export interface IStarsDeliveryProvider {
  getProviderName(): string;
  getCapabilities(): DeliveryProviderCapability;
  validateRecipient(telegramId: string): Promise<RecipientValidationResult>;
  deliverStars(input: StarsDeliveryInput): Promise<DeliveryProviderResult>;
  getHealth(): Promise<{ healthy: boolean; latencyMs?: number; error?: string; checkedAt: Date }>;
  reconcileDelivery(input: ReconcileDeliveryInput): Promise<ReconcileDeliveryResult>;
}
