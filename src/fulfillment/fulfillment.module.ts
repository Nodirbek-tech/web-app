import { Module } from '@nestjs/common';
import { TelegramModule } from '../telegram/telegram.module';
import { ReferralsModule } from '../referrals/referrals.module';
import { TelegramDeliveryModule } from '../telegram-delivery/telegram-delivery.module';
import { QueueModule } from '../queue/queue.module';
import { InventoryModule } from '../inventory/inventory.module';
import { AdminFulfillmentsController } from './admin/admin-fulfillments.controller';
import { AdminFulfillmentsService } from './admin/admin-fulfillments.service';
import { FulfillmentProcessorService } from './fulfillment-processor.service';
import { FulfillmentRetryService } from './fulfillment-retry.service';
import { FulfillmentService } from './fulfillment.service';
import { FulfillmentWorker } from './workers/fulfillment.worker';

@Module({
  imports: [TelegramModule, ReferralsModule, TelegramDeliveryModule, QueueModule, InventoryModule],
  controllers: [AdminFulfillmentsController],
  providers: [
    FulfillmentService,
    FulfillmentProcessorService,
    FulfillmentRetryService,
    AdminFulfillmentsService,
    FulfillmentWorker,
  ],
  exports: [FulfillmentService],
})
export class FulfillmentModule {}
