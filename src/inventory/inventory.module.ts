import { Module } from '@nestjs/common';
import { InventoryService } from './inventory.service';
import { InventoryReservationService } from './inventory-reservation.service';
import { InventoryController } from './inventory.controller';
import { InventoryDiagnosticsService } from './inventory-diagnostics.service';
import { InventoryDiagnosticsController } from './inventory-diagnostics.controller';

@Module({
  controllers: [InventoryController, InventoryDiagnosticsController],
  providers: [InventoryService, InventoryReservationService, InventoryDiagnosticsService],
  exports: [InventoryService, InventoryReservationService],
})
export class InventoryModule {}
