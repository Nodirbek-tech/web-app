import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TelegramDeliveryProviderFactory } from '../factories/telegram-delivery-provider.factory';
import { DeliveryRateLimitService } from './delivery-rate-limit.service';

export interface ProviderHealthStatus {
  providerMode: string;
  realDeliveryEnabled: boolean;
  starsProvider: string;
  premiumProvider: string;
  starsProviderHealth: {
    healthy: boolean;
    latencyMs?: number;
    error?: string;
    checkedAt: Date;
  };
  premiumProviderHealth: {
    healthy: boolean;
    latencyMs?: number;
    error?: string;
    checkedAt: Date;
  };
  starsCapabilities: {
    canDeliver: boolean;
    maxPerDelivery: number | null;
    rateLimitPerMinute: number;
  };
  premiumCapabilities: {
    canDeliver: boolean;
    supportedMonths: number[];
    rateLimitPerMinute: number;
  };
  rateLimitStatus: {
    starsProvider: ReturnType<DeliveryRateLimitService['getRateLimitStatus']>;
    premiumProvider: ReturnType<DeliveryRateLimitService['getRateLimitStatus']>;
  };
  checkedAt: Date;
}

@Injectable()
export class TelegramProviderHealthService {
  private readonly logger = new Logger(TelegramProviderHealthService.name);

  constructor(
    private readonly factory: TelegramDeliveryProviderFactory,
    private readonly rateLimitService: DeliveryRateLimitService,
    private readonly config: ConfigService,
  ) {}

  async getFullHealth(): Promise<ProviderHealthStatus> {
    const starsProvider = this.factory.getStarsProvider();
    const premiumProvider = this.factory.getPremiumProvider();

    const [starsHealth, premiumHealth] = await Promise.all([
      starsProvider.getHealth().catch((err: Error) => ({
        healthy: false,
        checkedAt: new Date(),
        error: err.message,
      })),
      premiumProvider.getHealth().catch((err: Error) => ({
        healthy: false,
        checkedAt: new Date(),
        error: err.message,
      })),
    ]);

    const starsCaps = starsProvider.getCapabilities();
    const premiumCaps = premiumProvider.getCapabilities();

    return {
      providerMode: this.factory.getProviderMode(),
      realDeliveryEnabled: this.factory.isRealDeliveryEnabled(),
      starsProvider: this.config.get<string>('telegram.starsProvider', '') || 'mock',
      premiumProvider: this.config.get<string>('telegram.premiumProvider', '') || 'mock',
      starsProviderHealth: starsHealth,
      premiumProviderHealth: premiumHealth,
      starsCapabilities: {
        canDeliver: starsCaps.canDeliverStars,
        maxPerDelivery: starsCaps.maxStarsPerDelivery,
        rateLimitPerMinute: starsCaps.rateLimitPerMinute,
      },
      premiumCapabilities: {
        canDeliver: premiumCaps.canDeliverPremium,
        supportedMonths: premiumCaps.supportedPremiumMonths,
        rateLimitPerMinute: premiumCaps.rateLimitPerMinute,
      },
      rateLimitStatus: {
        starsProvider: this.rateLimitService.getRateLimitStatus(starsProvider.getProviderName()),
        premiumProvider: this.rateLimitService.getRateLimitStatus(premiumProvider.getProviderName()),
      },
      checkedAt: new Date(),
    };
  }
}
