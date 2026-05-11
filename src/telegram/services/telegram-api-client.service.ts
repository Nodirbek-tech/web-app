import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TelegramApiResponseDto } from '../dto/telegram-api-response.dto';
import { TelegramApiErrorCode } from '../enums/telegram-api-error-code.enum';
import { NormalizedTelegramProviderResponse } from '../interfaces/telegram-provider-response.interface';
import { TelegramErrorNormalizerService } from './telegram-error-normalizer.service';
import { TelegramRetryService } from './telegram-retry.service';
import { TelegramSafeLoggerService } from './telegram-safe-logger.service';

export interface TelegramRequestOptions {
  timeoutMs?: number;
  skipRetry?: boolean;
}

interface TelegramCallSuccess<T> {
  ok: true;
  result: T;
}

interface TelegramCallFailure {
  ok: false;
  error: NormalizedTelegramProviderResponse;
}

export type TelegramCallResult<T> = TelegramCallSuccess<T> | TelegramCallFailure;

@Injectable()
export class TelegramApiClientService {
  private readonly providerName = 'real';

  constructor(
    private readonly config: ConfigService,
    private readonly retryService: TelegramRetryService,
    private readonly errorNormalizer: TelegramErrorNormalizerService,
    private readonly safeLogger: TelegramSafeLoggerService,
  ) {}

  async getMe(): Promise<TelegramCallResult<{ id: number; username?: string; first_name: string }>> {
    return this.callTelegramMethod('getMe');
  }

  async getChat(chatId: string): Promise<TelegramCallResult<{ id: number; type: string; username?: string }>> {
    return this.callTelegramMethod('getChat', { chat_id: chatId });
  }

  async callTelegramMethod<T = unknown>(
    method: string,
    payload?: Record<string, unknown>,
    options?: TelegramRequestOptions,
  ): Promise<TelegramCallResult<T>> {
    const botToken = this.config.get<string | null>('telegram.botToken');
    if (!botToken) {
      return {
        ok: false,
        error: {
          success: false,
          provider: this.providerName,
          code: TelegramApiErrorCode.BOT_NOT_CONFIGURED,
          message: 'TELEGRAM_BOT_TOKEN is not configured',
          retryable: false,
          attempts: 0,
        },
      };
    }

    const apiBaseUrl = this.config.get<string>('telegram.apiBaseUrl', 'https://api.telegram.org');
    const timeoutMs = options?.timeoutMs ?? this.config.get<number>('telegram.requestTimeoutMs', 10_000);
    const url = `${apiBaseUrl}/bot${botToken}/${method}`;
    const maskedUrl = `${apiBaseUrl}/bot***MASKED***/${method}`;
    const startedAt = Date.now();

    const doRequest = async (): Promise<TelegramApiResponseDto<T>> => {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const hasBody = payload && Object.keys(payload).length > 0;
        const response = await fetch(url, {
          method: hasBody ? 'POST' : 'GET',
          headers: hasBody ? { 'Content-Type': 'application/json' } : undefined,
          body: hasBody ? JSON.stringify(payload) : undefined,
          signal: controller.signal,
        });

        const body = (await response.json()) as TelegramApiResponseDto<T>;
        if (!body.ok) {
          // Throw a typed error so retry logic can inspect status
          const normalized = this.errorNormalizer.fromTelegramResponse(
            this.providerName,
            body,
            1,
          );
          throw Object.assign(new Error(normalized.message ?? 'Telegram API error'), {
            telegramErrorCode: body.error_code,
            telegramDescription: body.description,
            _retryable: normalized.retryable,
          });
        }
        return body;
      } finally {
        clearTimeout(timeoutId);
      }
    };

    if (options?.skipRetry) {
      try {
        const body = await doRequest();
        const durationMs = Date.now() - startedAt;
        this.safeLogger.logApiCall({ method, maskedUrl, durationMs, success: true, attempts: 1 });
        return { ok: true, result: body.result as T };
      } catch (err) {
        const durationMs = Date.now() - startedAt;
        const normalized = this.errorNormalizer.normalize(this.providerName, err, 1);
        this.safeLogger.logApiCall({ method, maskedUrl, durationMs, success: false, attempts: 1, statusCode: normalized.statusCode });
        return { ok: false, error: normalized };
      }
    }

    const retryResult = await this.retryService.executeWithRetry(
      doRequest,
      (err) => {
        if (err instanceof Error && '_retryable' in err) {
          return (err as { _retryable?: boolean })._retryable === true;
        }
        return true; // network errors are retryable by default
      },
      (err) => {
        if (err instanceof Error && 'telegramErrorCode' in err) {
          const apiErr = err as { telegramErrorCode?: number };
          if (apiErr.telegramErrorCode === 429) {
            // Would need the retry_after from response body here; handled in retry logic
            return undefined;
          }
        }
        return undefined;
      },
    );

    const durationMs = Date.now() - startedAt;

    if (retryResult.data) {
      this.safeLogger.logApiCall({ method, maskedUrl, durationMs, success: true, attempts: retryResult.attempts });
      return { ok: true, result: retryResult.data.result as T };
    }

    const normalized = this.errorNormalizer.normalize(
      this.providerName,
      retryResult.finalError,
      retryResult.attempts,
    );
    this.safeLogger.logApiCall({ method, maskedUrl, durationMs, success: false, attempts: retryResult.attempts, statusCode: normalized.statusCode });
    return { ok: false, error: normalized };
  }
}
