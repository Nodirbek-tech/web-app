import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TelegramBalanceResponseDto } from '../dto/telegram-balance-response.dto';
import { TelegramHealthResponseDto } from '../dto/telegram-health-response.dto';
import { TelegramUserValidationDto } from '../dto/telegram-user-validation.dto';
import { TelegramApiErrorCode } from '../enums/telegram-api-error-code.enum';
import { TelegramProviderHealthStatus } from '../enums/telegram-provider-health-status.enum';
import { TelegramProviderMode } from '../enums/telegram-provider-mode.enum';
import { NormalizedTelegramProviderResponse } from '../interfaces/telegram-provider-response.interface';
import { TelegramApiClientService } from '../services/telegram-api-client.service';
import { TelegramSafeLoggerService } from '../services/telegram-safe-logger.service';
import {
  ITelegramProvider,
  TelegramSendPremiumPayload,
  TelegramSendStarsPayload,
} from '../telegram-provider.interface';

@Injectable()
export class RealTelegramProvider implements ITelegramProvider {
  constructor(
    private readonly config: ConfigService,
    private readonly apiClient: TelegramApiClientService,
    private readonly safeLogger: TelegramSafeLoggerService,
  ) {}

  getProviderName(): string {
    return 'RealTelegramProvider';
  }

  getProviderMode(): TelegramProviderMode {
    return TelegramProviderMode.REAL;
  }

  async validateUser(input: TelegramUserValidationDto): Promise<NormalizedTelegramProviderResponse> {
    this.safeLogger.log(`validateUser: telegramId=${input.telegramId}`, 'RealTelegramProvider');
    const result = await this.apiClient.getChat(input.telegramId);

    if (!result.ok) {
      return { ...result.error, provider: this.getProviderName() };
    }

    return {
      success: true,
      provider: this.getProviderName(),
      retryable: false,
      attempts: 1,
      metadata: {
        chatId: result.result.id,
        chatType: result.result.type,
        username: result.result.username,
      },
    };
  }

  async getBalance(): Promise<TelegramBalanceResponseDto> {
    return {
      provider: this.getProviderName(),
      balanceKnown: false,
      availableStars: null,
      reservedStars: null,
      lowBalance: false,
      message:
        'Real Telegram balance tracking is configured but external Stars balance source is not implemented in Phase 5.',
      checkedAt: new Date(),
    };
  }

  // Phase 5: real Stars delivery is intentionally disabled.
  // This is a production-safety guard — do not remove until Fragment/real Stars API integration is complete.
  async sendStars(_input: TelegramSendStarsPayload): Promise<NormalizedTelegramProviderResponse> {
    this.safeLogger.warn('sendStars called on RealTelegramProvider — delivery not enabled in Phase 5', 'RealTelegramProvider');
    return {
      success: false,
      provider: this.getProviderName(),
      code: TelegramApiErrorCode.REAL_STARS_DELIVERY_NOT_ENABLED,
      message:
        'Real Telegram Stars delivery is not enabled in Phase 5. This phase builds the provider architecture foundation only.',
      retryable: false,
      attempts: 1,
    };
  }

  // Phase 5: real Premium delivery is intentionally disabled.
  async sendPremium(_input: TelegramSendPremiumPayload): Promise<NormalizedTelegramProviderResponse> {
    this.safeLogger.warn('sendPremium called on RealTelegramProvider — delivery not enabled in Phase 5', 'RealTelegramProvider');
    return {
      success: false,
      provider: this.getProviderName(),
      code: TelegramApiErrorCode.REAL_PREMIUM_DELIVERY_NOT_ENABLED,
      message:
        'Real Telegram Premium delivery is not enabled in Phase 5. This phase builds the provider architecture foundation only.',
      retryable: false,
      attempts: 1,
    };
  }

  async healthCheck(): Promise<TelegramHealthResponseDto> {
    const botToken = this.config.get<string | null>('telegram.botToken');
    const errors: string[] = [];

    if (!botToken) {
      return {
        status: TelegramProviderHealthStatus.UNHEALTHY,
        providerMode: TelegramProviderMode.REAL,
        providerName: this.getProviderName(),
        botConfigured: false,
        apiReachable: false,
        botUsername: null,
        errors: ['TELEGRAM_BOT_TOKEN is not configured'],
        checkedAt: new Date(),
      };
    }

    const result = await this.apiClient.getMe();

    if (!result.ok) {
      errors.push(result.error.message ?? result.error.code ?? 'Unknown error');
      this.safeLogger.logHealth(this.getProviderName(), false, errors[0]);
      return {
        status: TelegramProviderHealthStatus.UNHEALTHY,
        providerMode: TelegramProviderMode.REAL,
        providerName: this.getProviderName(),
        botConfigured: true,
        apiReachable: false,
        botUsername: null,
        errors,
        checkedAt: new Date(),
      };
    }

    const botUsername = result.result.username ?? result.result.first_name;
    this.safeLogger.logHealth(this.getProviderName(), true, `@${botUsername}`);

    return {
      status: TelegramProviderHealthStatus.HEALTHY,
      providerMode: TelegramProviderMode.REAL,
      providerName: this.getProviderName(),
      botConfigured: true,
      apiReachable: true,
      botUsername,
      errors: [],
      checkedAt: new Date(),
    };
  }
}
