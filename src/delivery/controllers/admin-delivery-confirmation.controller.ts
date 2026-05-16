import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { Roles, RolesGuard } from '../../common/guards/roles.guard';
import { AdminRole } from '../../common/enums/user-role.enum';
import { DeliveryConfirmationService } from '../services/delivery-confirmation.service';
import { ConfirmationQueryDto } from '../dto/confirmation-query.dto';
import { ReconcileConfirmationDto } from '../dto/reconcile-confirmation.dto';

@ApiTags('Admin Delivery Confirmations')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(AdminRole.ADMIN, AdminRole.SUPER_ADMIN)
@Controller('admin/delivery/confirmations')
export class AdminDeliveryConfirmationController {
  constructor(private readonly confirmationService: DeliveryConfirmationService) {}

  @Get()
  @ApiOperation({ summary: 'List delivery confirmations with filters and pagination' })
  @ApiResponse({ status: 200, description: 'Paginated confirmation list' })
  async listConfirmations(@Query() query: ConfirmationQueryDto) {
    return this.confirmationService.listConfirmations(query);
  }

  @Get('summary')
  @ApiOperation({ summary: 'Delivery confirmation summary (counts, recent)' })
  @ApiResponse({ status: 200, description: 'Confirmation summary' })
  async getSummary() {
    return this.confirmationService.getSummary();
  }

  @Get('diagnostics')
  @ApiOperation({ summary: 'Delivery confirmation diagnostics (orphans, mismatches, unknown)' })
  @ApiResponse({ status: 200, description: 'Confirmation diagnostics' })
  async getDiagnostics() {
    return this.confirmationService.getDiagnostics();
  }

  @Get('order/:orderId')
  @ApiOperation({ summary: 'Get all confirmations for a specific order' })
  @ApiParam({ name: 'orderId', description: 'Order ID' })
  @ApiResponse({ status: 200, description: 'Confirmations for order' })
  async getByOrderId(@Param('orderId') orderId: string) {
    return this.confirmationService.getConfirmationByOrderId(orderId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get delivery confirmation by ID' })
  @ApiParam({ name: 'id', description: 'Confirmation ID' })
  @ApiResponse({ status: 200, description: 'Confirmation detail' })
  @ApiResponse({ status: 404, description: 'Not found' })
  async getById(@Param('id') id: string) {
    return this.confirmationService.getConfirmationById(id);
  }

  @Post(':id/reconcile')
  @ApiOperation({ summary: 'Manually reconcile a delivery confirmation' })
  @ApiParam({ name: 'id', description: 'Confirmation ID' })
  @ApiResponse({ status: 200, description: 'Reconciled confirmation' })
  @ApiResponse({ status: 404, description: 'Not found' })
  async reconcile(
    @Param('id') id: string,
    @Body() dto: ReconcileConfirmationDto,
  ) {
    return this.confirmationService.reconcileConfirmation(id, dto.status, dto.notes);
  }
}
