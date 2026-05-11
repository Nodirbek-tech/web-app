import { Module } from '@nestjs/common';
import { MockTelegramDeliveryProvider } from './providers/mock-telegram-delivery.provider';
import { RealTelegramDeliveryProvider } from './providers/real-telegram-delivery.provider';
import { TelegramDeliveryProviderFactory } from './factories/telegram-delivery-provider.factory';
import { RecipientValidationService } from './services/recipient-validation.service';
import { DeliveryRateLimitService } from './services/delivery-rate-limit.service';
import { DeliveryTimeoutService } from './services/delivery-timeout.service';
import { DeliveryAttemptService } from './services/delivery-attempt.service';
import { DeliveryTimelineService } from './services/delivery-timeline.service';
import { DeliveryReconciliationService } from './services/delivery-reconciliation.service';
import { TelegramProviderHealthService } from './services/telegram-provider-health.service';
import { AdminTelegramDeliveryController } from './controllers/admin-telegram-delivery.controller';

@Module({
  controllers: [AdminTelegramDeliveryController],
  providers: [
    // Providers
    MockTelegramDeliveryProvider,
    RealTelegramDeliveryProvider,
    // Factory
    TelegramDeliveryProviderFactory,
    // Services
    RecipientValidationService,
    DeliveryRateLimitService,
    DeliveryTimeoutService,
    DeliveryAttemptService,
    DeliveryTimelineService,
    DeliveryReconciliationService,
    TelegramProviderHealthService,
  ],
  exports: [
    TelegramDeliveryProviderFactory,
    RecipientValidationService,
    DeliveryRateLimitService,
    DeliveryTimeoutService,
    DeliveryAttemptService,
    DeliveryTimelineService,
    DeliveryReconciliationService,
    TelegramProviderHealthService,
  ],
})
export class TelegramDeliveryModule {}
