import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

interface ProviderBucket {
  count: number;
  windowStart: number;
}

@Injectable()
export class DeliveryRateLimitService {
  private readonly logger = new Logger(DeliveryRateLimitService.name);
  private readonly buckets = new Map<string, ProviderBucket>();

  constructor(private readonly config: ConfigService) {}

  /** Returns true if the request is allowed, false if rate-limited. */
  tryAcquire(provider: string): boolean {
    const limit = this.config.get<number>('telegram.deliveryRateLimitPerMinute', 30);

    // Mock bypasses rate limit by default
    if (provider.toLowerCase().includes('mock')) return true;

    const now = Date.now();
    const bucket = this.buckets.get(provider) ?? { count: 0, windowStart: now };

    // Reset window if 60s passed
    if (now - bucket.windowStart >= 60_000) {
      bucket.count = 0;
      bucket.windowStart = now;
    }

    if (bucket.count >= limit) {
      this.logger.warn(`Rate limit exceeded for provider=${provider} (${bucket.count}/${limit} per minute)`);
      this.buckets.set(provider, bucket);
      return false;
    }

    bucket.count++;
    this.buckets.set(provider, bucket);
    return true;
  }

  getRateLimitStatus(provider: string): { count: number; limit: number; windowRemainingMs: number } {
    const limit = this.config.get<number>('telegram.deliveryRateLimitPerMinute', 30);
    const now = Date.now();
    const bucket = this.buckets.get(provider);
    if (!bucket) return { count: 0, limit, windowRemainingMs: 60_000 };
    const windowRemainingMs = Math.max(0, 60_000 - (now - bucket.windowStart));
    return { count: bucket.count, limit, windowRemainingMs };
  }
}
