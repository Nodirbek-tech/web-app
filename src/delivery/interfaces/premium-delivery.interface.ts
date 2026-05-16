export interface PremiumDeliveryRequest {
  orderId: string;
  telegramUserId: string;
  premiumMonths: number;
  idempotencyKey: string;
  username?: string;
  metadata?: Record<string, unknown>;
}
