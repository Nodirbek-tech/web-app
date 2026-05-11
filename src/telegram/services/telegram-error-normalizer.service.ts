import { Injectable } from '@nestjs/common';
import { TelegramApiErrorCode } from '../enums/telegram-api-error-code.enum';
import { NormalizedTelegramProviderResponse } from '../interfaces/telegram-provider-response.interface';
import { TelegramApiResponseDto } from '../dto/telegram-api-response.dto';

@Injectable()
export class TelegramErrorNormalizerService {
  normalize(
    provider: string,
    err: unknown,
    attempts = 1,
  ): NormalizedTelegramProviderResponse {
    // Telegram API responded with ok=false
    if (this.isTelegramApiError(err)) {
      return this.fromTelegramApiError(provider, err, attempts);
    }

    // fetch() / network error
    if (err instanceof Error) {
      return this.fromNetworkError(provider, err, attempts);
    }

    return {
      success: false,
      provider,
      code: TelegramApiErrorCode.UNKNOWN,
      message: String(err),
      retryable: false,
      attempts,
    };
  }

  fromTelegramResponse(
    provider: string,
    body: TelegramApiResponseDto,
    attempts = 1,
  ): NormalizedTelegramProviderResponse {
    const code = body.error_code;
    const description = body.description ?? 'Unknown Telegram error';
    const retryAfter = body.parameters?.retry_after;

    let errorCode: string;
    let retryable: boolean;

    switch (code) {
      case 400:
        errorCode = TelegramApiErrorCode.BAD_REQUEST;
        retryable = false;
        break;
      case 401:
        errorCode = TelegramApiErrorCode.UNAUTHORIZED;
        retryable = false;
        break;
      case 403:
        errorCode = TelegramApiErrorCode.FORBIDDEN;
        retryable = false;
        break;
      case 404:
        errorCode = TelegramApiErrorCode.NOT_FOUND;
        retryable = false;
        break;
      case 429:
        errorCode = TelegramApiErrorCode.RATE_LIMITED;
        retryable = true;
        break;
      default:
        if (code && code >= 500) {
          errorCode = TelegramApiErrorCode.SERVER_ERROR;
          retryable = true;
        } else {
          errorCode = TelegramApiErrorCode.UNKNOWN;
          retryable = false;
        }
    }

    return {
      success: false,
      provider,
      code: errorCode,
      message: description,
      retryable,
      statusCode: code,
      telegramErrorCode: code,
      telegramDescription: description,
      attempts,
      metadata: retryAfter ? { retryAfter } : undefined,
    };
  }

  // ─── private helpers ───────────────────────────────────────────────────────

  private fromNetworkError(
    provider: string,
    err: Error,
    attempts: number,
  ): NormalizedTelegramProviderResponse {
    const message = err.message.toLowerCase();

    if (err.name === 'AbortError' || message.includes('timeout') || message.includes('timed out')) {
      return {
        success: false,
        provider,
        code: TelegramApiErrorCode.NETWORK_TIMEOUT,
        message: 'Request timed out',
        retryable: true,
        attempts,
      };
    }

    if (message.includes('econnrefused') || message.includes('connection refused')) {
      return {
        success: false,
        provider,
        code: TelegramApiErrorCode.CONNECTION_REFUSED,
        message: 'Connection refused',
        retryable: true,
        attempts,
      };
    }

    return {
      success: false,
      provider,
      code: TelegramApiErrorCode.NETWORK_ERROR,
      message: err.message,
      retryable: true,
      attempts,
    };
  }

  private fromTelegramApiError(
    provider: string,
    err: { telegramErrorCode?: number; telegramDescription?: string },
    attempts: number,
  ): NormalizedTelegramProviderResponse {
    return this.fromTelegramResponse(
      provider,
      {
        ok: false,
        error_code: err.telegramErrorCode,
        description: err.telegramDescription,
      },
      attempts,
    );
  }

  private isTelegramApiError(
    err: unknown,
  ): err is { telegramErrorCode?: number; telegramDescription?: string } {
    return (
      typeof err === 'object' &&
      err !== null &&
      ('telegramErrorCode' in err || 'telegramDescription' in err)
    );
  }
}
