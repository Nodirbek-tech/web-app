import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IPaymentProvider } from '../providers/payment-provider.interface';
import { PaymentHealthCheckResult } from '../providers/payment-provider.types';

@Injectable()
export class PaymentProviderHealthService {
  private readonly logger = new Logger(PaymentProviderHealthService.name);

  constructor(private readonly config: ConfigService) {}

  async checkAll(providers: IPaymentProvider[]): Promise<PaymentHealthCheckResult[]> {
    return Promise.all(providers.map((p) => this.checkOne(p)));
  }

  async checkOne(provider: IPaymentProvider): Promise<PaymentHealthCheckResult> {
    const start = Date.now();
    try {
      const result = await provider.checkHealth();
      return { ...result, latencyMs: Date.now() - start };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.warn(`Health check failed for ${provider.providerName}: ${msg}`);
      return {
        provider: provider.providerName,
        healthy: false,
        latencyMs: Date.now() - start,
        error: msg,
        checkedAt: new Date(),
      };
    }
  }

  getActiveMode(): string {
    return this.config.get<string>('payment.providerMode', 'mock');
  }

  getActiveProviders(
    mockProvider: IPaymentProvider,
    paymeProvider: IPaymentProvider,
    clickProvider: IPaymentProvider,
  ): IPaymentProvider[] {
    const mode = this.getActiveMode();
    switch (mode) {
      case 'payme': return [paymeProvider];
      case 'click': return [clickProvider];
      case 'multi': return [paymeProvider, clickProvider];
      default: return [mockProvider];
    }
  }
}
