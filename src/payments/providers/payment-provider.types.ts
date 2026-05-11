export interface PaymentHealthCheckResult {
  provider: string;
  healthy: boolean;
  latencyMs?: number;
  error?: string;
  checkedAt: Date;
}

export interface PaymentProviderStatusResult {
  provider: string;
  mode: string;
  configured: boolean;
  testMode: boolean;
  features: string[];
}

export interface NormalizedWebhookEvent {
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
