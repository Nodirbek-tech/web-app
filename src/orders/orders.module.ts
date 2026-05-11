import { Module } from '@nestjs/common';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';
import { OrderNumberService } from './services/order-number.service';
import { OrderStatusService } from './services/order-status.service';

@Module({
  controllers: [OrdersController],
  providers: [OrdersService, OrderNumberService, OrderStatusService],
  exports: [OrdersService, OrderStatusService],
})
export class OrdersModule {}
