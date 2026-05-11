import { Injectable } from '@nestjs/common';
import { IPaymentProvider, PaymentSessionResult } from './payment-provider.interface';
import { PaymentHealthCheckResult, PaymentProviderStatusResult } from './payment-provider.types';

@Injectable()
export class MockPaymentProvider implements IPaymentProvider {
  readonly providerName = 'MOCK';

  async createSession(orderNumber: string, _amountUzs: number): Promise<PaymentSessionResult> {
    const ts = Date.now();
    const rand = Math.random().toString(36).slice(2, 8);
    const providerTransactionId = `mock_txn_${ts}_${rand}`;
    const paymentSessionId = `mock_sess_${ts}_${rand}`;
    const paymentUrl = `http://localhost:4000/mock-payment/${providerTransactionId}`;
    return { providerTransactionId, paymentSessionId, paymentUrl };
  }

  verifyWebhookSignature(_payload: Record<string, unknown>, signature: string): boolean {
    return signature === 'mock_valid_signature';
  }

  async checkHealth(): Promise<PaymentHealthCheckResult> {
    return {
      provider: this.providerName,
      healthy: true,
      latencyMs: 0,
      checkedAt: new Date(),
    };
  }

  getProviderStatus(): PaymentProviderStatusResult {
    return {
      provider: this.providerName,
      mode: 'mock',
      configured: true,
      testMode: true,
      features: ['createSession', 'mockWebhook'],
    };
  }
}
