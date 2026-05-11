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

@ApiTags('Admin Payments')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(AdminRole.ADMIN, AdminRole.SUPER_ADMIN)
@Controller('admin/payments')
export class AdminPaymentsController {
  constructor(private readonly adminPaymentsService: AdminPaymentsService) {}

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
