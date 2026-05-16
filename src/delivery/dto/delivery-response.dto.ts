import { DeliveryResultStatus } from '../enums/delivery-result-status.enum';
import { DeliveryProviderType } from '../enums/delivery-provider-type.enum';

export class DeliveryResponseDto {
  success!: boolean;
  status!: DeliveryResultStatus;
  providerType!: DeliveryProviderType;
  providerReferenceId?: string;
  retryable!: boolean;
  errorCode?: string;
  errorMessage?: string;
  rawResponse?: Record<string, unknown>;
  warnings?: string[];
}
