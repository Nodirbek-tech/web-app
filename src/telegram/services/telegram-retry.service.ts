import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TelegramSafeLoggerService } from './telegram-safe-logger.service';

export interface RetryResult<T> {
  data?: T;
  attempts: number;
  elapsedMs: number;
  retryable: boolean;
  finalError?: unknown;
}

@Injectable()
export class TelegramRetryService {
  private readonly maxAttempts: number;

  constructor(
    private readonly config: ConfigService,
    private readonly safeLogger: TelegramSafeLoggerService,
  ) {
    this.maxAttempts = this.config.get<number>('telegram.retryMaxAttempts', 3);
  }

  async executeWithRetry<T>(
    operation: () => Promise<T>,
    isRetryable: (err: unknown) => boolean,
    getRetryAfterMs?: (err: unknown) => number | undefined,
  ): Promise<RetryResult<T>> {
    const startedAt = Date.now();
    let lastError: unknown;

    for (let attempt = 1; attempt <= this.maxAttempts; attempt++) {
      try {
        const data = await operation();
        return { data, attempts: attempt, elapsedMs: Date.now() - startedAt, retryable: false };
      } catch (err) {
        lastError = err;

        if (attempt >= this.maxAttempts || !isRetryable(err)) {
          break;
        }

        // Respect retry_after from rate-limit responses, else exponential backoff
        const retryAfterMs = getRetryAfterMs?.(err);
        const delayMs = retryAfterMs ?? this.backoffMs(attempt);

        this.safeLogger.logRetry(attempt, this.maxAttempts, String(err), delayMs);
        await this.sleep(delayMs);
      }
    }

    return {
      attempts: this.maxAttempts,
      elapsedMs: Date.now() - startedAt,
      retryable: isRetryable(lastError),
      finalError: lastError,
    };
  }

  isRetryableHttpStatus(statusCode: number): boolean {
    return statusCode === 429 || statusCode >= 500;
  }

  isNonRetryableHttpStatus(statusCode: number): boolean {
    return [400, 401, 403, 404].includes(statusCode);
  }

  private backoffMs(attempt: number): number {
    // 1s, 2s, 4s — capped at 30s
    return Math.min(1000 * Math.pow(2, attempt - 1), 30_000);
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
