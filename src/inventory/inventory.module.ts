import { Module } from '@nestjs/common';
import { InventoryService } from './inventory.service';
import { InventoryReservationService } from './inventory-reservation.service';
import { InventoryController } from './inventory.controller';

@Module({
  controllers: [InventoryController],
  providers: [InventoryService, InventoryReservationService],
  exports: [InventoryService, InventoryReservationService],
})
export class InventoryModule {}
