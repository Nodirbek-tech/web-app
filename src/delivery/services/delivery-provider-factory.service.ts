import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DeliveryProviderRegistryService } from './delivery-provider-registry.service';
import { MockDeliveryProvider } from '../providers/mock/mock-delivery.provider';
import { TelegramRealDeliveryProvider } from '../providers/telegram-real/telegram-real-delivery.provider';
import { IDeliveryProvider, DeliveryResult } from '../interfaces/delivery-provider.interface';
import { DeliveryProviderType } from '../enums/delivery-provider-type.enum';
import { DeliveryResultStatus } from '../enums/delivery-result-status.enum';
import { DeliveryRequestDto } from '../dto/delivery-request.dto';
import { DeliveryResponseDto } from '../dto/delivery-response.dto';

@Injectable()
export class DeliveryProviderFactoryService implements OnModuleInit {
  private readonly logger = new Logger(DeliveryProviderFactoryService.name);

  constructor(
    private readonly registry: DeliveryProviderRegistryService,
    private readonly mockProvider: MockDeliveryProvider,
    private readonly telegramRealProvider: TelegramRealDeliveryProvider,
    private readonly config: ConfigService,
  ) {}

  onModuleInit(): void {
    this.registry.register(this.mockProvider);
    // Always register TELEGRAM_REAL for diagnostics visibility, even when disabled
    this.registry.register(this.telegramRealProvider);
    this.logger.log(
      `Delivery provider factory initialized — default provider: ${this.getDefaultProviderType()}`,
    );
  }

  getProvider(type?: DeliveryProviderType): IDeliveryProvider {
    const resolved = type ?? this.getDefaultProviderType();
    const provider = this.registry.getProvider(resolved);

    if (!provider) {
      this.logger.warn(`Provider not found for type=${resolved}, falling back to MOCK`);
      return this.mockProvider;
    }

    // If the resolved real provider is disabled and it's the default, fall back to MOCK
    if (resolved === DeliveryProviderType.TELEGRAM_REAL && !provider.getProviderInfo().enabled) {
      this.logger.warn(
        `TELEGRAM_REAL provider is disabled — falling back to MOCK for delivery`,
      );
      return this.mockProvider;
    }

    return provider;
  }

  getDefaultProvider(): IDeliveryProvider {
    return this.getProvider();
  }

  getDefaultProviderType(): DeliveryProviderType {
    const deliveryDefault = this.config.get<string>('telegram.deliveryDefaultProvider', 'MOCK');
    if (deliveryDefault === 'TELEGRAM_REAL') {
      return DeliveryProviderType.TELEGRAM_REAL;
    }
    // Legacy fallback: respect TELEGRAM_PROVIDER_MODE=real if DELIVERY_DEFAULT_PROVIDER not set
    const mode = this.config.get<string>('telegram.providerMode', 'mock');
    return mode === 'real' ? DeliveryProviderType.TELEGRAM_REAL : DeliveryProviderType.MOCK;
  }

  async deliver(request: DeliveryRequestDto): Promise<DeliveryResponseDto> {
    const provider = this.getDefaultProvider();
    const info = provider.getProviderInfo();

    this.logger.log(
      `[DeliveryFactory] provider=${info.type} order=${request.orderId} type=${request.productType}`,
    );

    const validation = await provider.validateDeliveryRequest({
      orderId: request.orderId,
      telegramUserId: request.telegramUserId,
      productType: request.productType,
    });

    if (!validation.valid) {
      return {
        success: false,
        status: DeliveryResultStatus.VALIDATION_FAILED,
        providerType: info.type,
        retryable: false,
        errorCode: validation.errorCode,
        errorMessage: validation.errorMessage,
      };
    }

    let result: DeliveryResult;
    if (request.productType === 'STARS') {
      result = await provider.deliverStars({
        orderId: request.orderId,
        telegramUserId: request.telegramUserId,
        quantity: request.quantity!,
        idempotencyKey: request.idempotencyKey,
        username: request.username,
        metadata: request.metadata,
      });
    } else {
      result = await provider.deliverPremium({
        orderId: request.orderId,
        telegramUserId: request.telegramUserId,
        premiumMonths: request.premiumMonths!,
        idempotencyKey: request.idempotencyKey,
        username: request.username,
        metadata: request.metadata,
      });
    }

    return result;
  }
}
