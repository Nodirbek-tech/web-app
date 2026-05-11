import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MockTelegramDeliveryProvider } from '../providers/mock-telegram-delivery.provider';
import { RealTelegramDeliveryProvider } from '../providers/real-telegram-delivery.provider';
import { IStarsDeliveryProvider } from '../interfaces/stars-delivery-provider.interface';
import { IPremiumDeliveryProvider } from '../interfaces/premium-delivery-provider.interface';

@Injectable()
export class TelegramDeliveryProviderFactory {
  constructor(
    private readonly config: ConfigService,
    private readonly mockProvider: MockTelegramDeliveryProvider,
    private readonly realProvider: RealTelegramDeliveryProvider,
  ) {}

  getStarsProvider(): IStarsDeliveryProvider {
    if (this.useReal()) return this.realProvider;
    return this.mockProvider;
  }

  getPremiumProvider(): IPremiumDeliveryProvider {
    if (this.useReal()) return this.realProvider;
    return this.mockProvider;
  }

  getProviderMode(): string {
    return this.config.get<string>('telegram.providerMode', 'mock');
  }

  isRealDeliveryEnabled(): boolean {
    return (
      this.config.get<string>('telegram.providerMode', 'mock') === 'real' &&
      this.config.get<boolean>('telegram.realDeliveryEnabled', false)
    );
  }

  private useReal(): boolean {
    return this.isRealDeliveryEnabled();
  }
}
