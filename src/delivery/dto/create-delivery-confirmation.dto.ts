import { DeliveryProviderAccountType } from '@prisma/client';

export interface CreateDeliveryConfirmationInput {
  orderId: string;
  fulfillmentLogId?: string;
  providerAccountId?: string;
  providerType: DeliveryProviderAccountType;
  quantity: number;
  productType: string;
  providerReferenceId?: string;
  externalDeliveryId?: string;
  providerResponse?: Record<string, unknown>;
  notes?: string;
}
