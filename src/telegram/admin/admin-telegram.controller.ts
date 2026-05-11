import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { TelegramBalanceResponseDto } from '../dto/telegram-balance-response.dto';
import { TelegramHealthResponseDto } from '../dto/telegram-health-response.dto';
import { TelegramProviderStatusDto } from '../dto/telegram-provider-status.dto';
import { TelegramService } from '../telegram.service';

@ApiTags('Admin Telegram')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard)
@Controller('admin/telegram')
export class AdminTelegramController {
  constructor(private readonly telegramService: TelegramService) {}

  @Get('balance')
  @ApiOperation({ summary: 'Get current Telegram Stars bot balance' })
  @ApiResponse({ status: 200, type: TelegramBalanceResponseDto })
  getBalance(): Promise<TelegramBalanceResponseDto> {
    return this.telegramService.getBalance();
  }

  @Get('provider-status')
  @ApiOperation({ summary: 'Get Telegram provider mode and delivery capability status' })
  @ApiResponse({ status: 200, type: TelegramProviderStatusDto })
  async getProviderStatus(): Promise<TelegramProviderStatusDto> {
    const { providerMode, providerName } = this.telegramService.getProviderStatus();
    const balance = await this.telegramService.getBalance();
    return {
      providerMode,
      providerName,
      botConfigured: providerMode === 'real',
      apiBaseUrl: 'https://api.telegram.org',
      realDeliveryEnabled: false,
      starsDeliveryEnabled: false,
      premiumDeliveryEnabled: false,
      balanceKnown: balance.balanceKnown,
      timestamp: new Date(),
    };
  }

  @Get('health')
  @ApiOperation({ summary: 'Run Telegram provider health check' })
  @ApiResponse({ status: 200, type: TelegramHealthResponseDto })
  getHealth(): Promise<TelegramHealthResponseDto> {
    return this.telegramService.healthCheck();
  }
}
