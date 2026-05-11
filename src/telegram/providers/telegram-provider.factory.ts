import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TelegramProviderMode } from '../enums/telegram-provider-mode.enum';
import { ITelegramProvider } from '../telegram-provider.interface';
import { MockTelegramProvider } from './mock-telegram.provider';
import { RealTelegramProvider } from './real-telegram.provider';

@Injectable()
export class TelegramProviderFactory {
  constructor(
    private readonly config: ConfigService,
    private readonly mockProvider: MockTelegramProvider,
    private readonly realProvider: RealTelegramProvider,
  ) {}

  getActiveProvider(): ITelegramProvider {
    const mode = this.config.get<string>('telegram.providerMode', TelegramProviderMode.MOCK);
    switch (mode) {
      case TelegramProviderMode.MOCK:
        return this.mockProvider;
      case TelegramProviderMode.REAL:
        return this.realProvider;
      default:
        throw new Error(
          `Invalid TELEGRAM_PROVIDER_MODE="${mode}". Allowed values: mock, real`,
        );
    }
  }
}
