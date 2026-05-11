import { BadRequestException, Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { CreateOrderDto } from './dto/create-order.dto';
import { OrderResponseDto } from './dto/order-response.dto';
import { OrderStatusResponseDto } from './dto/order-status-response.dto';
import { OrdersService } from './orders.service';

@ApiTags('Orders')
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  @Public()
  @ApiOperation({ summary: 'Create a new order' })
  @ApiResponse({ status: 201, description: 'Order created successfully', type: OrderResponseDto })
  @ApiResponse({ status: 404, description: 'Product not found or inactive' })
  @ApiResponse({ status: 409, description: 'Order conflict — retry' })
  async create(@Body() dto: CreateOrderDto): Promise<OrderResponseDto> {
    return this.ordersService.create(dto);
  }

  @Get()
  @Public()
  @ApiOperation({ summary: 'List recent orders for a Telegram user' })
  @ApiQuery({ name: 'telegramId', required: true, description: 'Telegram user ID', example: '123456789' })
  @ApiQuery({ name: 'limit', required: false, description: 'Max results (default 20)', example: 20 })
  @ApiResponse({ status: 200, description: 'Returns latest orders for user', type: [OrderStatusResponseDto] })
  async findByUser(
    @Query('telegramId') telegramId: string,
    @Query('limit') limit?: string,
  ): Promise<OrderStatusResponseDto[]> {
    if (!telegramId) throw new BadRequestException('telegramId is required');
    return this.ordersService.findByTelegramId(telegramId, limit ? parseInt(limit, 10) : 20);
  }

  @Get(':orderNumber')
  @Public()
  @ApiOperation({ summary: 'Get order status by order number' })
  @ApiParam({
    name: 'orderNumber',
    description: 'Human-readable order number',
    example: 'SP-20260509-000001',
  })
  @ApiResponse({
    status: 200,
    description: 'Returns order status and summary',
    type: OrderStatusResponseDto,
  })
  @ApiResponse({ status: 404, description: 'Order not found' })
  async findOne(@Param('orderNumber') orderNumber: string): Promise<OrderStatusResponseDto> {
    return this.ordersService.findByOrderNumber(orderNumber);
  }
}
