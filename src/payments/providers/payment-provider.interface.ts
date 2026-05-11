import { PaymentHealthCheckResult, PaymentProviderStatusResult } from './payment-provider.types';

export interface PaymentSessionResult {
  providerTransactionId: string;
  paymentSessionId: string;
  paymentUrl: string;
}

export interface IPaymentProvider {
  readonly providerName: string;
  createSession(orderNumber: string, amountUzs: number): Promise<PaymentSessionResult>;
  verifyWebhookSignature(payload: Record<string, unknown>, signature: string): boolean;
  checkHealth(): Promise<PaymentHealthCheckResult>;
  getProviderStatus(): PaymentProviderStatusResult;
}
