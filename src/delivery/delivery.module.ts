import { Module } from '@nestjs/common';
import { InventoryModule } from '../inventory/inventory.module';
import { MockDeliveryProvider } from './providers/mock/mock-delivery.provider';
import { TelegramRealDeliveryProvider } from './providers/telegram-real/telegram-real-delivery.provider';
import { DeliveryProviderRegistryService } from './services/delivery-provider-registry.service';
import { DeliveryProviderFactoryService } from './services/delivery-provider-factory.service';
import { ProviderAccountService } from './services/provider-account.service';
import { DeliveryRoutingService } from './services/delivery-routing.service';
import { DeliveryConfirmationService } from './services/delivery-confirmation.service';
import { DeliverySafetyService } from './services/delivery-safety.service';
import { AdminDeliveryController } from './controllers/admin-delivery.controller';
import { AdminProviderAccountController } from './controllers/admin-provider-account.controller';
import { AdminDeliveryRoutingController } from './controllers/admin-delivery-routing.controller';
import { AdminDeliveryConfirmationController } from './controllers/admin-delivery-confirmation.controller';
import { AdminDeliverySafetyController } from './controllers/admin-delivery-safety.controller';

@Module({
  imports: [InventoryModule],
  controllers: [
    AdminDeliveryController,
    AdminProviderAccountController,
    AdminDeliveryRoutingController,
    AdminDeliveryConfirmationController,
    AdminDeliverySafetyController,
  ],
  providers: [
    MockDeliveryProvider,
    TelegramRealDeliveryProvider,
    DeliveryProviderRegistryService,
    DeliveryProviderFactoryService,
    ProviderAccountService,
    DeliveryRoutingService,
    DeliveryConfirmationService,
    DeliverySafetyService,
  ],
  exports: [
    DeliveryProviderRegistryService,
    DeliveryProviderFactoryService,
    ProviderAccountService,
    DeliveryRoutingService,
    DeliveryConfirmationService,
    DeliverySafetyService,
  ],
})
export class DeliveryModule {}
