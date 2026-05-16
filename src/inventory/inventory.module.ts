import { Module } from '@nestjs/common';
import { InventoryService } from './inventory.service';
import { InventoryReservationService } from './inventory-reservation.service';
import { InventoryController } from './inventory.controller';
import { InventoryDiagnosticsService } from './inventory-diagnostics.service';
import { InventoryDiagnosticsController } from './inventory-diagnostics.controller';
import { InventoryReconciliationService } from './inventory-reconciliation.service';
import { InventoryReconciliationController } from './inventory-reconciliation.controller';

@Module({
  controllers: [InventoryController, InventoryDiagnosticsController, InventoryReconciliationController],
  providers: [InventoryService, InventoryReservationService, InventoryDiagnosticsService, InventoryReconciliationService],
  exports: [InventoryService, InventoryReservationService],
})
export class InventoryModule {}
