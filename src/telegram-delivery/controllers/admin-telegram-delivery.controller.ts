import { Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { Roles, RolesGuard } from '../../common/guards/roles.guard';
import { AdminRole } from '../../common/enums/user-role.enum';
import { TelegramProviderHealthService } from '../services/telegram-provider-health.service';
import { DeliveryReconciliationService } from '../services/delivery-reconciliation.service';
import { DeliveryAttemptService } from '../services/delivery-attempt.service';
import { DeliveryTimelineService } from '../services/delivery-timeline.service';

@ApiTags('Admin Telegram Delivery')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(AdminRole.ADMIN, AdminRole.SUPER_ADMIN)
@Controller('admin/telegram-delivery')
export class AdminTelegramDeliveryController {
  constructor(
    private readonly healthService: TelegramProviderHealthService,
    private readonly reconciliationService: DeliveryReconciliationService,
    private readonly attemptService: DeliveryAttemptService,
    private readonly timelineService: DeliveryTimelineService,
  ) {}

  @Get('health')
  @ApiOperation({ summary: 'Get delivery provider health and capabilities' })
  @ApiResponse({ status: 200, description: 'Provider health status' })
  async getHealth() {
    return this.healthService.getFullHealth();
  }

  @Post('reconcile/:orderId')
  @ApiOperation({ summary: 'Run delivery reconciliation for a specific order' })
  @ApiParam({ name: 'orderId', description: 'Order ID (cuid)' })
  @ApiResponse({ status: 200, description: 'Reconciliation result' })
  @ApiResponse({ status: 404, description: 'Order not found' })
  async reconcile(@Param('orderId') orderId: string) {
    return this.reconciliationService.reconcileOrder(orderId);
  }

  @Get('stuck-deliveries')
  @ApiOperation({ summary: 'List delivery attempts stuck past timeout' })
  @ApiResponse({ status: 200, description: 'Stuck delivery attempts' })
  async getStuckDeliveries() {
    return this.reconciliationService.findStuckDeliveries();
  }

  @Get('attempts/:orderId')
  @ApiOperation({ summary: 'Get all delivery attempts for an order' })
  @ApiParam({ name: 'orderId', description: 'Order ID (cuid)' })
  @ApiResponse({ status: 200, description: 'Delivery attempts list' })
  async getAttempts(@Param('orderId') orderId: string) {
    return this.attemptService.findByOrderId(orderId);
  }

  @Get('timeline/:orderId')
  @ApiOperation({ summary: 'Get full delivery event timeline for an order' })
  @ApiParam({ name: 'orderId', description: 'Order ID (cuid)' })
  @ApiResponse({ status: 200, description: 'Delivery timeline events' })
  async getTimeline(@Param('orderId') orderId: string) {
    return this.timelineService.getTimeline(orderId);
  }
}
