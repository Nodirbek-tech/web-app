import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { Roles, RolesGuard } from '../common/guards/roles.guard';
import { AdminRole } from '../common/enums/user-role.enum';
import { InventoryReconciliationService } from './inventory-reconciliation.service';

@ApiTags('Admin - Inventory Reconciliation')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(AdminRole.ADMIN, AdminRole.SUPER_ADMIN)
@Controller('admin/inventory/reconciliation')
export class InventoryReconciliationController {
  constructor(private readonly reconciliationService: InventoryReconciliationService) {}

  @Get('summary')
  @ApiOperation({ summary: 'Reconciliation summary — account/reservation/ledger health overview' })
  @ApiResponse({ status: 200, description: 'Aggregated reconciliation summary with healthy flag' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async getSummary() {
    return this.reconciliationService.getReconciliationSummary();
  }

  @Get('accounts')
  @ApiOperation({ summary: 'Per-account reconciliation — balance vs reservation aggregate comparison' })
  @ApiResponse({ status: 200, description: 'Per-account reconciliation with mismatch flags and warnings' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async getAccountReconciliation() {
    return this.reconciliationService.getAccountReconciliation();
  }

  @Get('orders/:orderId')
  @ApiOperation({ summary: 'Order-level reconciliation — reservation, ledger, and idempotency diagnostics' })
  @ApiParam({ name: 'orderId', description: 'Order ID to reconcile' })
  @ApiResponse({ status: 200, description: 'Order reconciliation with idempotency diagnostics and warnings' })
  @ApiResponse({ status: 404, description: 'Order not found' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async getOrderReconciliation(@Param('orderId') orderId: string) {
    return this.reconciliationService.getOrderReconciliation(orderId);
  }

  @Get('warnings')
  @ApiOperation({ summary: 'Grouped reconciliation warnings — critical, warning, and info severity' })
  @ApiResponse({ status: 200, description: 'Warnings grouped by severity with healthy flag' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async getWarnings() {
    return this.reconciliationService.getWarnings();
  }
}
