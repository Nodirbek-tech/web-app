import { Injectable } from '@nestjs/common';
import { DeliveryErrorCode, RecipientValidationResult } from '../interfaces/delivery-provider-result.interface';

@Injectable()
export class RecipientValidationService {
  validateTelegramId(telegramId: string | null | undefined): RecipientValidationResult {
    if (!telegramId || telegramId.trim() === '') {
      return {
        valid: false,
        normalizedTelegramId: '',
        errorCode: DeliveryErrorCode.RECIPIENT_INVALID,
        errorMessage: 'Telegram ID is required',
      };
    }

    const normalized = telegramId.trim();
    // Telegram IDs are positive integers
    if (!/^\d+$/.test(normalized)) {
      return {
        valid: false,
        normalizedTelegramId: normalized,
        errorCode: DeliveryErrorCode.RECIPIENT_INVALID,
        errorMessage: 'Telegram ID must be a numeric string',
      };
    }

    return { valid: true, normalizedTelegramId: normalized };
  }

  validateUsername(username: string | null | undefined): string | undefined {
    if (!username) return undefined;
    const trimmed = username.trim().replace(/^@/, '');
    if (trimmed.length < 5 || trimmed.length > 32) return undefined;
    if (!/^[a-zA-Z0-9_]+$/.test(trimmed)) return undefined;
    return trimmed;
  }
}
