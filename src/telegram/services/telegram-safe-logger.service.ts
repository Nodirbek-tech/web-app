import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class TelegramSafeLoggerService {
  private readonly logger = new Logger('TelegramProvider');

  constructor(private readonly config: ConfigService) {}

  private mask(text: string): string {
    const token = this.config.get<string | null>('telegram.botToken');
    if (!token) return text;
    // Replace all occurrences — URL-embedded and header values
    return text.split(token).join('***MASKED***');
  }

  log(message: string, context?: string): void {
    this.logger.log(this.mask(message), context);
  }

  warn(message: string, context?: string): void {
    this.logger.warn(this.mask(message), context);
  }

  error(message: string, stack?: string, context?: string): void {
    this.logger.error(this.mask(message), stack ? this.mask(stack) : undefined, context);
  }

  logApiCall(opts: {
    method: string;
    maskedUrl: string;
    durationMs: number;
    success: boolean;
    attempts: number;
    statusCode?: number;
  }): void {
    const { method, maskedUrl, durationMs, success, attempts, statusCode } = opts;
    const status = success ? 'OK' : `FAIL${statusCode ? `(${statusCode})` : ''}`;
    this.logger.log(
      `${method} ${maskedUrl} → ${status} | ${durationMs}ms | attempts=${attempts}`,
      'TelegramApi',
    );
  }

  logRetry(attempt: number, maxAttempts: number, reason: string, delayMs: number): void {
    this.logger.warn(
      `Retry ${attempt}/${maxAttempts} in ${delayMs}ms: ${this.mask(reason)}`,
      'TelegramRetry',
    );
  }

  logHealth(providerName: string, healthy: boolean, detail?: string): void {
    const msg = `${providerName} health: ${healthy ? 'HEALTHY' : 'UNHEALTHY'}${detail ? ` — ${this.mask(detail)}` : ''}`;
    if (healthy) {
      this.logger.log(msg, 'TelegramHealth');
    } else {
      this.logger.warn(msg, 'TelegramHealth');
    }
  }
}
