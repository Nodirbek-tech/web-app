import { TelegramProviderMode } from './enums/telegram-provider-mode.enum';
import { NormalizedTelegramProviderResponse } from './interfaces/telegram-provider-response.interface';
import { TelegramBalanceResponseDto } from './dto/telegram-balance-response.dto';
import { TelegramHealthResponseDto } from './dto/telegram-health-response.dto';
import { TelegramUserValidationDto } from './dto/telegram-user-validation.dto';

export interface TelegramSendStarsPayload {
  telegramUserId: string;
  quantity: number;
  orderNumber?: string;
  idempotencyKey?: string;
}

export interface TelegramSendPremiumPayload {
  telegramUserId: string;
  premiumMonths: number;
  orderNumber?: string;
  idempotencyKey?: string;
}

export interface ITelegramProvider {
  getProviderName(): string;
  getProviderMode(): TelegramProviderMode;
  validateUser(input: TelegramUserValidationDto): Promise<NormalizedTelegramProviderResponse>;
  getBalance(): Promise<TelegramBalanceResponseDto>;
  sendStars(input: TelegramSendStarsPayload): Promise<NormalizedTelegramProviderResponse>;
  sendPremium(input: TelegramSendPremiumPayload): Promise<NormalizedTelegramProviderResponse>;
  healthCheck(): Promise<TelegramHealthResponseDto>;
}

export const TELEGRAM_PROVIDER = 'TELEGRAM_PROVIDER';

// Phase 4 backward-compat aliases (kept so existing imports don't break)
/** @deprecated use TelegramSendStarsPayload */
export type TelegramStarsPayload = TelegramSendStarsPayload;
/** @deprecated use TelegramSendPremiumPayload */
export type TelegramPremiumPayload = TelegramSendPremiumPayload;
/** @deprecated use NormalizedTelegramProviderResponse */
export type TelegramFulfillmentResult = NormalizedTelegramProviderResponse;
/** @deprecated use TelegramBalanceResponseDto */
export interface TelegramBalanceResult {
  provider: string;
  balanceStars: number;
  threshold: number;
  isLow: boolean;
}
