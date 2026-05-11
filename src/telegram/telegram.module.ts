import { Module } from '@nestjs/common';
import { AdminTelegramController } from './admin/admin-telegram.controller';
import { MockTelegramProvider } from './providers/mock-telegram.provider';
import { RealTelegramProvider } from './providers/real-telegram.provider';
import { TelegramProviderFactory } from './providers/telegram-provider.factory';
import { TelegramApiClientService } from './services/telegram-api-client.service';
import { TelegramBalanceService } from './services/telegram-balance.service';
import { TelegramErrorNormalizerService } from './services/telegram-error-normalizer.service';
import { TelegramHealthService } from './services/telegram-health.service';
import { TelegramRetryService } from './services/telegram-retry.service';
import { TelegramSafeLoggerService } from './services/telegram-safe-logger.service';
import { TELEGRAM_PROVIDER } from './telegram-provider.interface';
import { TelegramService } from './telegram.service';

@Module({
  controllers: [AdminTelegramController],
  providers: [
    // Infrastructure
    TelegramSafeLoggerService,
    TelegramErrorNormalizerService,
    TelegramRetryService,
    TelegramApiClientService,

    // Concrete providers
    MockTelegramProvider,
    RealTelegramProvider,
    TelegramProviderFactory,

    // TELEGRAM_PROVIDER token — resolved at startup by factory
    {
      provide: TELEGRAM_PROVIDER,
      useFactory: (factory: TelegramProviderFactory) => factory.getActiveProvider(),
      inject: [TelegramProviderFactory],
    },

    // Services that use TELEGRAM_PROVIDER token
    TelegramBalanceService,
    TelegramHealthService,

    // Main service (uses factory directly for dynamic dispatch)
    TelegramService,
  ],
  exports: [TelegramService, TelegramProviderFactory, TelegramSafeLoggerService],
})
export class TelegramModule {}
