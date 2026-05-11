import { Body, Controller, Get, Headers, HttpCode, Ip, Param, Post } from '@nestjs/common';
import {
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { RawResponse } from '../common/decorators/raw-response.decorator';
import { CreatePaymentSessionDto } from './dto/create-payment-session.dto';
import { MockWebhookDto } from './dto/mock-webhook.dto';
import {
  PaymentSessionResponseDto,
  PaymentStatusResponseDto,
} from './dto/payment-status-response.dto';
import { PaymentsService } from './payments.service';
import { WebhookService } from './webhooks/webhook.service';
import { PaymeProvider } from './providers/payme/payme.provider';
import { ClickProvider } from './providers/click/click.provider';
import { ClickWebhookDto } from './providers/click/click.dto';

@ApiTags('Payments')
@Controller('payments')
export class PaymentsController {
  constructor(
    private readonly paymentsService: PaymentsService,
    private readonly webhookService: WebhookService,
    private readonly paymeProvider: PaymeProvider,
    private readonly clickProvider: ClickProvider,
  ) {}

  // ─── POST /payments/create-session ────────────────────────────────────────

  @Post('create-session')
  @Public()
  @ApiOperation({ summary: 'Create a payment session for a PENDING_PAYMENT order' })
  @ApiResponse({
    status: 201,
    description: 'Payment session created (or existing session returned)',
    type: PaymentSessionResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Order is not in PENDING_PAYMENT status' })
  @ApiResponse({ status: 404, description: 'Order not found' })
  async createSession(@Body() dto: CreatePaymentSessionDto): Promise<PaymentSessionResponseDto> {
    return this.paymentsService.createSession(dto);
  }

  // ─── POST /payments/webhook/mock ──────────────────────────────────────────

  @Post('webhook/mock')
  @Public()
  @ApiTags('Payment Webhooks')
  @ApiOperation({
    summary: 'Mock payment provider webhook',
    description:
      'Simulates a payment provider callback. Use signature "mock_valid_signature" to pass verification.',
  })
  @ApiResponse({
    status: 200,
    description: 'Webhook received',
    schema: { example: { received: true, alreadyProcessed: false } },
  })
  async mockWebhook(
    @Body() dto: MockWebhookDto,
    @Headers() headers: Record<string, string>,
  ) {
    return this.webhookService.processMockWebhook(dto, headers);
  }

  // ─── POST /payments/webhook/payme ─────────────────────────────────────────

  @Post('webhook/payme')
  @Public()
  @HttpCode(200)
  @RawResponse()
  @ApiTags('Payment Webhooks')
  @ApiOperation({
    summary: 'Payme JSON-RPC 2.0 webhook endpoint',
    description:
      'Handles all Payme merchant API methods (CheckPerformTransaction, CreateTransaction, PerformTransaction, CancelTransaction, CheckTransaction, GetStatement). Requires Basic Auth header.',
  })
  @ApiResponse({ status: 200, description: 'JSON-RPC 2.0 response' })
  async paymeWebhook(
    @Body() body: Record<string, unknown>,
    @Headers('authorization') authHeader: string,
  ): Promise<Record<string, unknown>> {
    return this.paymeProvider.handleRpcRequest(body, authHeader) as unknown as Promise<Record<string, unknown>>;
  }

  // ─── POST /payments/webhook/click ─────────────────────────────────────────

  @Post('webhook/click')
  @Public()
  @HttpCode(200)
  @RawResponse()
  @ApiTags('Payment Webhooks')
  @ApiOperation({
    summary: 'Click payment webhook endpoint',
    description: 'Handles Click prepare (action=0) and complete (action=1) webhook events.',
  })
  @ApiResponse({ status: 200, description: 'Click webhook response' })
  async clickWebhook(
    @Body() dto: ClickWebhookDto,
    @Ip() ip: string,
  ): Promise<Record<string, unknown>> {
    return this.clickProvider.handleWebhook(dto, ip) as unknown as Promise<Record<string, unknown>>;
  }

  // ─── GET /payments/:orderNumber/status ────────────────────────────────────

  @Get(':orderNumber/status')
  @Public()
  @ApiOperation({ summary: 'Get public payment status for an order' })
  @ApiParam({
    name: 'orderNumber',
    example: 'SP-20260509-000001',
    description: 'Human-readable order number',
  })
  @ApiResponse({
    status: 200,
    description: 'Returns order and payment status',
    type: PaymentStatusResponseDto,
  })
  @ApiResponse({ status: 404, description: 'Order not found' })
  async getStatus(@Param('orderNumber') orderNumber: string): Promise<PaymentStatusResponseDto> {
    return this.paymentsService.getPaymentStatus(orderNumber);
  }
}
