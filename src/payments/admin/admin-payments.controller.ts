import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { PaymentProvider, TransactionStatus } from '@prisma/client';
import { AdminRole } from '../../common/enums/user-role.enum';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { Roles, RolesGuard } from '../../common/guards/roles.guard';
import { AdminPaymentsService } from './admin-payments.service';
import { AdminPaymentQueryDto } from './dto/admin-payment-query.dto';
import { PaymentReconciliationService } from '../services/payment-reconciliation.service';

@ApiTags('Admin Payments')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(AdminRole.ADMIN, AdminRole.SUPER_ADMIN)
@Controller('admin/payments')
export class AdminPaymentsController {
  constructor(
    private readonly adminPaymentsService: AdminPaymentsService,
    private readonly reconciliationService: PaymentReconciliationService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List all payment transactions with filters (Admin)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'status', required: false, enum: TransactionStatus })
  @ApiQuery({ name: 'provider', required: false, enum: PaymentProvider })
  @ApiQuery({ name: 'orderNumber', required: false, type: String })
  @ApiQuery({ name: 'fromDate', required: false, type: String, example: '2026-05-01T00:00:00.000Z' })
  @ApiQuery({ name: 'toDate', required: false, type: String, example: '2026-05-31T23:59:59.999Z' })
  @ApiResponse({
    status: 200,
    description: 'Returns paginated transactions with order and user info',
    schema: {
      example: {
        data: [],
        meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
      },
    },
  })
  async findAll(@Query() query: AdminPaymentQueryDto) {
    return this.adminPaymentsService.findAll(query);
  }

  @Get('reconciliation')
  @ApiOperation({ summary: 'Get payment reconciliation summary for a provider and date range (Admin)' })
  @ApiQuery({ name: 'provider', required: true, type: String, example: 'PAYME' })
  @ApiQuery({ name: 'fromDate', required: false, type: String, example: '2026-05-01T00:00:00.000Z' })
  @ApiQuery({ name: 'toDate', required: false, type: String, example: '2026-05-31T23:59:59.999Z' })
  @ApiResponse({ status: 200, description: 'Returns reconciliation summary' })
  async getReconciliation(
    @Query('provider') provider: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    const from = fromDate ? new Date(fromDate) : new Date(Date.now() - 24 * 60 * 60 * 1000);
    const to = toDate ? new Date(toDate) : new Date();
    return this.reconciliationService.getSummary(provider, from, to);
  }

  @Get('reconciliation/unprocessed')
  @ApiOperation({ summary: 'Get unprocessed webhooks for a provider in last N hours (Admin)' })
  @ApiQuery({ name: 'provider', required: true, type: String, example: 'PAYME' })
  @ApiQuery({ name: 'limitHours', required: false, type: Number, example: 24 })
  @ApiResponse({ status: 200, description: 'Returns unprocessed webhook logs' })
  async getUnprocessedWebhooks(
    @Query('provider') provider: string,
    @Query('limitHours') limitHours?: string,
  ) {
    return this.reconciliationService.findUnprocessedWebhooks(provider, limitHours ? parseInt(limitHours, 10) : 24);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get full transaction detail by ID (Admin)' })
  @ApiParam({ name: 'id', description: 'Transaction ID (cuid)', example: 'clxxxxxxxxxxxxxxxx' })
  @ApiResponse({
    status: 200,
    description: 'Returns transaction with order, user, product, and related webhook logs',
  })
  @ApiResponse({ status: 404, description: 'Transaction not found' })
  async findOne(@Param('id') id: string) {
    return this.adminPaymentsService.findOne(id);
  }
}
