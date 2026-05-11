import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { MockPaymentProvider } from '../providers/mock.provider';
import { PaymeProvider } from '../providers/payme/payme.provider';
import { ClickProvider } from '../providers/click/click.provider';
import { PaymentProviderHealthService } from '../services/payment-provider-health.service';
import {
  AdminProvidersHealthResponseDto,
  AdminProvidersStatusResponseDto,
} from './dto/admin-provider-status.dto';

@ApiTags('Admin Payment Providers')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard)
@Controller('admin/payments/providers')
export class AdminPaymentProvidersController {
  constructor(
    private readonly healthService: PaymentProviderHealthService,
    private readonly mockProvider: MockPaymentProvider,
    private readonly paymeProvider: PaymeProvider,
    private readonly clickProvider: ClickProvider,
  ) {}

  @Get('health')
  @ApiOperation({ summary: 'Health check for all active payment providers' })
  @ApiResponse({ status: 200, type: AdminProvidersHealthResponseDto })
  async health(): Promise<AdminProvidersHealthResponseDto> {
    const activeProviders = this.healthService.getActiveProviders(
      this.mockProvider,
      this.paymeProvider,
      this.clickProvider,
    );
    const results = await this.healthService.checkAll(activeProviders);
    return {
      activeMode: this.healthService.getActiveMode(),
      providers: results,
      allHealthy: results.every((r) => r.healthy),
      checkedAt: new Date(),
    };
  }

  @Get('status')
  @ApiOperation({ summary: 'Configuration status for all payment providers' })
  @ApiResponse({ status: 200, type: AdminProvidersStatusResponseDto })
  status(): AdminProvidersStatusResponseDto {
    const providers = [this.mockProvider, this.paymeProvider, this.clickProvider];
    return {
      activeMode: this.healthService.getActiveMode(),
      providers: providers.map((p) => p.getProviderStatus()),
      timestamp: new Date(),
    };
  }
}
