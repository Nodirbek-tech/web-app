import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { Roles, RolesGuard } from '../common/guards/roles.guard';
import { AdminRole } from '../common/enums/user-role.enum';
import { InventoryDiagnosticsService } from './inventory-diagnostics.service';

@ApiTags('Admin - Inventory Diagnostics')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(AdminRole.ADMIN, AdminRole.SUPER_ADMIN)
@Controller('admin/inventory/diagnostics')
export class InventoryDiagnosticsController {
  constructor(private readonly diagnosticsService: InventoryDiagnosticsService) {}

  @Get('summary')
  @ApiOperation({ summary: 'Inventory diagnostics summary — counts, totals, warnings' })
  @ApiResponse({ status: 200, description: 'Aggregated diagnostics summary' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async getSummary() {
    return this.diagnosticsService.getSummary();
  }

  @Get('reservations/stuck')
  @ApiOperation({ summary: 'List stuck RESERVED reservations older than threshold' })
  @ApiQuery({ name: 'olderThanMinutes', required: false, type: Number, example: 30, description: 'Age threshold in minutes (default: 30)' })
  @ApiResponse({ status: 200, description: 'List of stuck reservations with classified reason' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async getStuckReservations(@Query('olderThanMinutes') olderThanMinutes?: string) {
    const minutes = olderThanMinutes !== undefined
      ? Math.max(0, parseInt(olderThanMinutes, 10) || 0)
      : 30;
    return this.diagnosticsService.getStuckReservations(minutes);
  }

  @Get('reservations')
  @ApiOperation({ summary: 'List reservations with optional filters and pagination' })
  @ApiQuery({ name: 'status', required: false, type: String, enum: ['RESERVED', 'DELIVERED', 'RELEASED', 'FAILED'] })
  @ApiQuery({ name: 'orderId', required: false, type: String })
  @ApiQuery({ name: 'olderThanMinutes', required: false, type: Number })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 50 })
  @ApiResponse({ status: 200, description: 'Paginated reservation list' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async listReservations(
    @Query('status') status?: string,
    @Query('orderId') orderId?: string,
    @Query('olderThanMinutes') olderThanMinutes?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.diagnosticsService.listReservations({
      status,
      orderId,
      olderThanMinutes: olderThanMinutes !== undefined ? parseInt(olderThanMinutes, 10) : undefined,
      page: page ? Math.max(1, parseInt(page, 10) || 1) : 1,
      limit: limit ? Math.min(200, Math.max(1, parseInt(limit, 10) || 50)) : 50,
    });
  }

  @Get('orders/:orderId')
  @ApiOperation({ summary: 'Full order inventory lifecycle diagnostics' })
  @ApiParam({ name: 'orderId', description: 'Order ID to inspect' })
  @ApiResponse({ status: 200, description: 'Order lifecycle with reservation, fulfillment logs, ledger entries, and warnings' })
  @ApiResponse({ status: 404, description: 'Order not found' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async getOrderDiagnostics(@Param('orderId') orderId: string) {
    return this.diagnosticsService.getOrderDiagnostics(orderId);
  }

  @Get('accounts')
  @ApiOperation({ summary: 'Inventory account consistency diagnostics' })
  @ApiResponse({ status: 200, description: 'Per-account consistency check with warnings' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async getAccountConsistency() {
    return this.diagnosticsService.getAccountConsistency();
  }

  @Get('ledger')
  @ApiOperation({ summary: 'Ledger consistency diagnostics — totals, by-type breakdown, duplicate detection' })
  @ApiResponse({ status: 200, description: 'Ledger summary with suspicious duplicates and recent entries' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async getLedgerDiagnostics() {
    return this.diagnosticsService.getLedgerDiagnostics();
  }
}
