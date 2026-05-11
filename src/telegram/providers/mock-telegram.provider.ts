import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TelegramBalanceResponseDto } from '../dto/telegram-balance-response.dto';
import { TelegramHealthResponseDto } from '../dto/telegram-health-response.dto';
import { TelegramUserValidationDto } from '../dto/telegram-user-validation.dto';
import { TelegramProviderHealthStatus } from '../enums/telegram-provider-health-status.enum';
import { TelegramProviderMode } from '../enums/telegram-provider-mode.enum';
import { NormalizedTelegramProviderResponse } from '../interfaces/telegram-provider-response.interface';
import { TelegramSafeLoggerService } from '../services/telegram-safe-logger.service';
import {
  ITelegramProvider,
  TelegramSendPremiumPayload,
  TelegramSendStarsPayload,
} from '../telegram-provider.interface';

@Injectable()
export class MockTelegramProvider implements ITelegramProvider {
  private mockBalance: number;

  constructor(
    private readonly config: ConfigService,
    private readonly safeLogger: TelegramSafeLoggerService,
  ) {
    this.mockBalance = this.config.get<number>('telegram.mockStarsBalance', 10000);
  }

  getProviderName(): string {
    return 'MockTelegramProvider';
  }

  getProviderMode(): TelegramProviderMode {
    return TelegramProviderMode.MOCK;
  }

  async validateUser(input: TelegramUserValidationDto): Promise<NormalizedTelegramProviderResponse> {
    this.safeLogger.log(`[MOCK] validateUser: telegramId=${input.telegramId}`, 'MockTelegramProvider');
    return {
      success: true,
      provider: this.getProviderName(),
      retryable: false,
      metadata: { telegramId: input.telegramId, mock: true },
    };
  }

  async getBalance(): Promise<TelegramBalanceResponseDto> {
    const threshold = this.config.get<number>('telegram.lowBalanceThreshold', 1000);
    return {
      provider: this.getProviderName(),
      balanceKnown: true,
      availableStars: this.mockBalance,
      reservedStars: 0,
      lowBalance: this.mockBalance < threshold,
      threshold,
      checkedAt: new Date(),
    };
  }

  async sendStars(input: TelegramSendStarsPayload): Promise<NormalizedTelegramProviderResponse> {
    if (this.config.get<boolean>('telegram.mockForceFailure', false)) {
      return {
        success: false,
        provider: this.getProviderName(),
        code: 'MOCK_FORCED_FAILURE',
        message: 'Mock forced failure',
        retryable: false,
        attempts: 1,
      };
    }

    if (this.mockBalance < input.quantity) {
      return {
        success: false,
        provider: this.getProviderName(),
        code: 'INSUFFICIENT_BALANCE',
        message: `Insufficient balance: have ${this.mockBalance}, need ${input.quantity}`,
        retryable: false,
        attempts: 1,
      };
    }

    this.mockBalance -= input.quantity;
    const ts = Date.now();
    this.safeLogger.log(
      `[MOCK] Sent ${input.quantity} stars to ${input.telegramUserId}`,
      'MockTelegramProvider',
    );

    return {
      success: true,
      provider: this.getProviderName(),
      retryable: false,
      attempts: 1,
      providerRequestId: `mock_req_${ts}`,
      providerResponseId: `mock_res_${ts}`,
      providerPayload: {
        telegramUserId: input.telegramUserId,
        quantity: input.quantity,
        remainingBalance: this.mockBalance,
      },
    };
  }

  async sendPremium(input: TelegramSendPremiumPayload): Promise<NormalizedTelegramProviderResponse> {
    if (this.config.get<boolean>('telegram.mockForceFailure', false)) {
      return {
        success: false,
        provider: this.getProviderName(),
        code: 'MOCK_FORCED_FAILURE',
        message: 'Mock forced failure',
        retryable: false,
        attempts: 1,
      };
    }

    const ts = Date.now();
    this.safeLogger.log(
      `[MOCK] Sent ${input.premiumMonths}mo Premium to ${input.telegramUserId}`,
      'MockTelegramProvider',
    );

    return {
      success: true,
      provider: this.getProviderName(),
      retryable: false,
      attempts: 1,
      providerRequestId: `mock_req_${ts}`,
      providerResponseId: `mock_res_${ts}`,
      providerPayload: { telegramUserId: input.telegramUserId, premiumMonths: input.premiumMonths },
    };
  }

  async healthCheck(): Promise<TelegramHealthResponseDto> {
    return {
      status: TelegramProviderHealthStatus.HEALTHY,
      providerMode: TelegramProviderMode.MOCK,
      providerName: this.getProviderName(),
      botConfigured: false,
      apiReachable: true,
      botUsername: 'mock_bot',
      errors: [],
      checkedAt: new Date(),
    };
  }
}
