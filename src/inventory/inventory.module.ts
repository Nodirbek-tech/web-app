import { Module } from '@nestjs/common';
import { InventoryService } from './inventory.service';
import { InventoryReservationService } from './inventory-reservation.service';
import { InventoryController } from './inventory.controller';
import { InventoryDiagnosticsService } from './inventory-diagnostics.service';
import { InventoryDiagnosticsController } from './inventory-diagnostics.controller';
import { InventoryReconciliationService } from './inventory-reconciliation.service';
import { InventoryReconciliationController } from './inventory-reconciliation.controller';
import { InventoryAlertService } from './inventory-alert.service';
import { InventoryAlertController } from './inventory-alert.controller';
import { InventoryRoutingService } from './inventory-routing.service';
import { InventoryRoutingController } from './inventory-routing.controller';

@Module({
  controllers: [
    InventoryController,
    InventoryDiagnosticsController,
    InventoryReconciliationController,
    InventoryAlertController,
    InventoryRoutingController,
  ],
  providers: [
    InventoryService,
    InventoryReservationService,
    InventoryDiagnosticsService,
    InventoryReconciliationService,
    InventoryAlertService,
    InventoryRoutingService,
  ],
  exports: [InventoryService, InventoryReservationService, InventoryRoutingService],
})
export class InventoryModule {}
