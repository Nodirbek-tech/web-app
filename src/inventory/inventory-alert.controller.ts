import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { InventoryAlertSeverity, InventoryAlertType } from '@prisma/client';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { Roles, RolesGuard } from '../common/guards/roles.guard';
import { AdminRole } from '../common/enums/user-role.enum';
import { InventoryAlertService } from './inventory-alert.service';

@ApiTags('Admin - Inventory Alerts')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(AdminRole.ADMIN, AdminRole.SUPER_ADMIN)
@Controller('admin/inventory/alerts')
export class InventoryAlertController {
  constructor(private readonly alertService: InventoryAlertService) {}

  @Get()
  @ApiOperation({ summary: 'List inventory alerts with optional filters' })
  @ApiQuery({ name: 'resolved', required: false, type: Boolean })
  @ApiQuery({ name: 'severity', required: false, enum: InventoryAlertSeverity })
  @ApiQuery({ name: 'type', required: false, enum: InventoryAlertType })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiResponse({ status: 200, description: 'Paginated alert list' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async listAlerts(
    @Query('resolved') resolved?: string,
    @Query('severity') severity?: InventoryAlertSeverity,
    @Query('type') type?: InventoryAlertType,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.alertService.listAlerts({
      resolved: resolved !== undefined ? resolved === 'true' : undefined,
      severity,
      type,
      page: page ? parseInt(page, 10) : undefined,
      limit: limit ? parseInt(limit, 10) : undefined,
    });
  }

  @Get('summary')
  @ApiOperation({ summary: 'Alert summary — counts by severity, affected accounts, latest alert timestamp' })
  @ApiResponse({ status: 200, description: 'Alert summary with healthy flag' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async getAlertSummary() {
    return this.alertService.getAlertSummary();
  }

  @Post('run-checks')
  @ApiOperation({ summary: 'Manually trigger low balance scan across all active accounts' })
  @ApiResponse({ status: 200, description: 'Scan result with counts of alerts created and resolved' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async runChecks() {
    return this.alertService.runLowBalanceChecks();
  }
}
