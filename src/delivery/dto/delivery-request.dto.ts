export class DeliveryRequestDto {
  orderId!: string;
  telegramUserId!: string;
  username?: string;
  productType!: 'STARS' | 'PREMIUM';
  quantity?: number;
  premiumMonths?: number;
  inventoryAccountId?: string;
  idempotencyKey!: string;
  metadata?: Record<string, unknown>;
}
