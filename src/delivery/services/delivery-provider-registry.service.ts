import { Injectable, Logger } from '@nestjs/common';
import { IDeliveryProvider } from '../interfaces/delivery-provider.interface';
import { DeliveryProviderType } from '../enums/delivery-provider-type.enum';

@Injectable()
export class DeliveryProviderRegistryService {
  private readonly logger = new Logger(DeliveryProviderRegistryService.name);
  private readonly providers = new Map<DeliveryProviderType, IDeliveryProvider>();

  register(provider: IDeliveryProvider): void {
    const info = provider.getProviderInfo();
    this.providers.set(info.type, provider);
    this.logger.log(`Delivery provider registered: ${info.name} (${info.type})`);
  }

  getProvider(type: DeliveryProviderType): IDeliveryProvider | undefined {
    return this.providers.get(type);
  }

  getAllProviders(): IDeliveryProvider[] {
    return Array.from(this.providers.values());
  }

  getEnabledProviders(): IDeliveryProvider[] {
    return this.getAllProviders().filter((p) => p.getProviderInfo().enabled);
  }

  hasProvider(type: DeliveryProviderType): boolean {
    return this.providers.has(type);
  }
}
