import { ConfigService } from '@nestjs/config';
import { TelegramRealProviderConfig } from './telegram-real.types';

export function loadTelegramRealConfig(config: ConfigService): TelegramRealProviderConfig {
  return {
    enabled: config.get<boolean>('telegram.telegramRealEnabled', false),
    dryRun: config.get<boolean>('telegram.telegramRealDryRun', true),
    providerName: config.get<string>('telegram.telegramRealProviderName', 'Telegram Real Provider'),
    maxStarsPerDelivery: config.get<number>('telegram.telegramRealMaxStarsPerDelivery', 1000),
    supportsStars: config.get<boolean>('telegram.telegramRealSupportsStars', true),
    supportsPremium: config.get<boolean>('telegram.telegramRealSupportsPremium', false),
  };
}
