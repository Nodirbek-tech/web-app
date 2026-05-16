import { Module } from '@nestjs/common';
import { MockDeliveryProvider } from './providers/mock/mock-delivery.provider';
import { TelegramRealDeliveryProvider } from './providers/telegram-real/telegram-real-delivery.provider';
import { DeliveryProviderRegistryService } from './services/delivery-provider-registry.service';
import { DeliveryProviderFactoryService } from './services/delivery-provider-factory.service';
import { ProviderAccountService } from './services/provider-account.service';
import { AdminDeliveryController } from './controllers/admin-delivery.controller';
import { AdminProviderAccountController } from './controllers/admin-provider-account.controller';

@Module({
  controllers: [AdminDeliveryController, AdminProviderAccountController],
  providers: [
    MockDeliveryProvider,
    TelegramRealDeliveryProvider,
    DeliveryProviderRegistryService,
    DeliveryProviderFactoryService,
    ProviderAccountService,
  ],
  exports: [
    DeliveryProviderRegistryService,
    DeliveryProviderFactoryService,
    ProviderAccountService,
  ],
})
export class DeliveryModule {}
