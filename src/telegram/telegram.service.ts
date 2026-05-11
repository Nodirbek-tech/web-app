import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { TelegramBalanceResponseDto } from './dto/telegram-balance-response.dto';
import { TelegramHealthResponseDto } from './dto/telegram-health-response.dto';
import { TelegramUserValidationDto } from './dto/telegram-user-validation.dto';
import { NormalizedTelegramProviderResponse } from './interfaces/telegram-provider-response.interface';
import { TelegramProviderFactory } from './providers/telegram-provider.factory';
import { TelegramSafeLoggerService } from './services/telegram-safe-logger.service';
import { TelegramSendPremiumPayload, TelegramSendStarsPayload } from './telegram-provider.interface';

@Injectable()
export class TelegramService {
  constructor(
    private readonly factory: TelegramProviderFactory,
    private readonly prisma: PrismaService,
    private readonly safeLogger: TelegramSafeLoggerService,
  ) {}

  sendStars(payload: TelegramSendStarsPayload): Promise<NormalizedTelegramProviderResponse> {
    return this.factory.getActiveProvider().sendStars(payload);
  }

  sendPremium(payload: TelegramSendPremiumPayload): Promise<NormalizedTelegramProviderResponse> {
    return this.factory.getActiveProvider().sendPremium(payload);
  }

  validateUser(input: TelegramUserValidationDto): Promise<NormalizedTelegramProviderResponse> {
    return this.factory.getActiveProvider().validateUser(input);
  }

  getBalance(): Promise<TelegramBalanceResponseDto> {
    return this.factory.getActiveProvider().getBalance();
  }

  healthCheck(): Promise<TelegramHealthResponseDto> {
    return this.factory.getActiveProvider().healthCheck();
  }

  getProviderStatus() {
    const provider = this.factory.getActiveProvider();
    return {
      providerMode: provider.getProviderMode(),
      providerName: provider.getProviderName(),
    };
  }

  async checkAndAlertLowBalance(): Promise<void> {
    try {
      const balance = await this.factory.getActiveProvider().getBalance();
      if (balance.balanceKnown && balance.lowBalance) {
        this.safeLogger.warn(
          `Low balance alert: ${balance.availableStars} stars (threshold: ${balance.threshold})`,
          'TelegramService',
        );
        await this.prisma.notification.create({
          data: {
            type: 'LOW_BALANCE',
            title: 'Low Telegram Stars Balance',
            message: `Stars balance is ${balance.availableStars}, below threshold of ${balance.threshold}`,
            metadata: {
              provider: balance.provider,
              balance: balance.availableStars,
              threshold: balance.threshold,
            },
          },
        });
      }
    } catch (err) {
      this.safeLogger.error('Failed to check Telegram balance', String(err), 'TelegramService');
    }
  }

  async recordBalanceChange(
    provider: string,
    balanceBefore: number,
    balanceAfter: number,
    reason: string,
  ): Promise<void> {
    await this.prisma.balanceLog.create({
      data: { provider, balanceBefore, balanceAfter, changeAmount: balanceAfter - balanceBefore, reason },
    });
  }
}
