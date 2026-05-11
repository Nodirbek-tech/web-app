import { Module } from '@nestjs/common';
import { TelegramModule } from '../telegram/telegram.module';
import { AdminFulfillmentsController } from './admin/admin-fulfillments.controller';
import { AdminFulfillmentsService } from './admin/admin-fulfillments.service';
import { FulfillmentProcessorService } from './fulfillment-processor.service';
import { FulfillmentRetryService } from './fulfillment-retry.service';
import { FulfillmentService } from './fulfillment.service';

@Module({
  imports: [TelegramModule],
  controllers: [AdminFulfillmentsController],
  providers: [
    FulfillmentService,
    FulfillmentProcessorService,
    FulfillmentRetryService,
    AdminFulfillmentsService,
  ],
  exports: [FulfillmentService],
})
export class FulfillmentModule {}
