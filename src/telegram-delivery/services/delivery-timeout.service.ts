import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DeliveryErrorCode, DeliveryProviderResult } from '../interfaces/delivery-provider-result.interface';

@Injectable()
export class DeliveryTimeoutService {
  private readonly logger = new Logger(DeliveryTimeoutService.name);

  constructor(private readonly config: ConfigService) {}

  async withTimeout<T extends DeliveryProviderResult>(
    provider: string,
    operation: () => Promise<T>,
    recipient: string,
    productType: 'STARS' | 'PREMIUM',
  ): Promise<T | DeliveryProviderResult> {
    const timeoutMs = this.config.get<number>('telegram.deliveryTimeoutMs', 30_000);

    const timeoutPromise = new Promise<DeliveryProviderResult>((resolve) =>
      setTimeout(() => {
        this.logger.warn(`Delivery timeout after ${timeoutMs}ms for provider=${provider} recipient=${recipient}`);
        resolve({
          success: false,
          provider,
          recipient,
          productType,
          errorCode: DeliveryErrorCode.TIMEOUT,
          errorMessage: `Delivery timed out after ${timeoutMs}ms`,
          retryable: true,
        });
      }, timeoutMs),
    );

    return Promise.race([operation(), timeoutPromise]);
  }
}
