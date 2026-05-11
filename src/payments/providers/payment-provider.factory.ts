import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PaymentProvider } from '@prisma/client';
import { IPaymentProvider } from './payment-provider.interface';
import { MockPaymentProvider } from './mock.provider';
import { PaymeProvider } from './payme/payme.provider';
import { ClickProvider } from './click/click.provider';

@Injectable()
export class PaymentProviderFactory {
  constructor(
    private readonly config: ConfigService,
    private readonly mockProvider: MockPaymentProvider,
    private readonly paymeProvider: PaymeProvider,
    private readonly clickProvider: ClickProvider,
  ) {}

  getProvider(provider: PaymentProvider): IPaymentProvider {
    switch (provider) {
      case PaymentProvider.MOCK:
        return this.mockProvider;
      case PaymentProvider.PAYME:
        return this.paymeProvider;
      case PaymentProvider.CLICK:
        return this.clickProvider;
      default:
        throw new BadRequestException(`Payment provider "${provider}" is not supported`);
    }
  }

  getDefaultProvider(): IPaymentProvider {
    const mode = this.config.get<string>('payment.providerMode', 'mock');
    switch (mode) {
      case 'payme': return this.paymeProvider;
      case 'click': return this.clickProvider;
      default: return this.mockProvider;
    }
  }

  getAllProviders(): IPaymentProvider[] {
    return [this.mockProvider, this.paymeProvider, this.clickProvider];
  }
}
