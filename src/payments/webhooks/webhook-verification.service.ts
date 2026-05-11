import { Injectable } from '@nestjs/common';
import { MockPaymentProvider } from '../providers/mock.provider';

@Injectable()
export class WebhookVerificationService {
  constructor(private readonly mockProvider: MockPaymentProvider) {}

  verifyMock(payload: Record<string, unknown>, signature: string): boolean {
    return this.mockProvider.verifyWebhookSignature(payload, signature);
  }

  // Stub — replace with real Payme/Click HMAC logic in Phase 4+
  verifyPayme(_payload: Record<string, unknown>, _signature: string): boolean {
    return false;
  }

  verifyClick(_payload: Record<string, unknown>, _signature: string): boolean {
    return false;
  }
}
