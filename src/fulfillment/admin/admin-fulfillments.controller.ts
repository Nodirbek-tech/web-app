import { Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { FulfillmentListQueryDto } from '../dto/fulfillment-list-query.dto';
import { FulfillmentResponseDto } from '../dto/fulfillment-response.dto';
import { RetryFulfillmentResponseDto } from '../dto/retry-fulfillment-response.dto';
import { AdminFulfillmentsService } from './admin-fulfillments.service';

@ApiTags('Admin Fulfillments')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard)
@Controller('admin/fulfillments')
export class AdminFulfillmentsController {
  constructor(private readonly adminFulfillmentsService: AdminFulfillmentsService) {}

  @Get()
  @ApiOperation({ summary: 'List all fulfillment logs' })
  @ApiResponse({ status: 200 })
  findAll(@Query() query: FulfillmentListQueryDto) {
    return this.adminFulfillmentsService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get fulfillment log by ID' })
  @ApiResponse({ status: 200, type: FulfillmentResponseDto })
  @ApiResponse({ status: 404 })
  findOne(@Param('id') id: string): Promise<FulfillmentResponseDto> {
    return this.adminFulfillmentsService.findOne(id);
  }

  @Post(':orderId/retry')
  @ApiOperation({ summary: 'Manually retry fulfillment for a failed order' })
  @ApiResponse({ status: 201, type: RetryFulfillmentResponseDto })
  @ApiResponse({ status: 400 })
  @ApiResponse({ status: 404 })
  retryOrder(@Param('orderId') orderId: string): Promise<RetryFulfillmentResponseDto> {
    return this.adminFulfillmentsService.retryOrder(orderId);
  }
}
