export class NormalizedWebhookDto {
  provider: string;
  providerTransactionId: string;
  providerPaymentId?: string;
  orderId?: string;
  amountUzs: number;
  status: 'SUCCESS' | 'FAILED' | 'PENDING' | 'CANCELLED';
  failureReason?: string;
  rawPayload: Record<string, unknown>;
  receivedAt: Date;
}
