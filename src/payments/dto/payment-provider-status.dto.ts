export class PaymentProviderStatusDto {
  provider: string;
  mode: string;
  configured: boolean;
  testMode: boolean;
  features: string[];
}

export class PaymentProvidersStatusResponseDto {
  activeMode: string;
  providers: PaymentProviderStatusDto[];
  timestamp: Date;
}
