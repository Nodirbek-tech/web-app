export interface StarsDeliveryRequest {
  orderId: string;
  telegramUserId: string;
  quantity: number;
  idempotencyKey: string;
  username?: string;
  metadata?: Record<string, unknown>;
}
