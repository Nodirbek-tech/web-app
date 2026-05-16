import { Module } from '@nestjs/common';
import { MockDeliveryProvider } from './providers/mock/mock-delivery.provider';
import { DeliveryProviderRegistryService } from './services/delivery-provider-registry.service';
import { DeliveryProviderFactoryService } from './services/delivery-provider-factory.service';
import { AdminDeliveryController } from './controllers/admin-delivery.controller';

@Module({
  controllers: [AdminDeliveryController],
  providers: [
    MockDeliveryProvider,
    DeliveryProviderRegistryService,
    DeliveryProviderFactoryService,
  ],
  exports: [
    DeliveryProviderRegistryService,
    DeliveryProviderFactoryService,
  ],
})
export class DeliveryModule {}
