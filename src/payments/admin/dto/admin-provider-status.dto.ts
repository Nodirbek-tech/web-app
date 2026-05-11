export class AdminProviderHealthDto {
  provider: string;
  healthy: boolean;
  latencyMs?: number;
  error?: string;
  checkedAt: Date;
}

export class AdminProviderStatusDto {
  provider: string;
  mode: string;
  configured: boolean;
  testMode: boolean;
  features: string[];
}

export class AdminProvidersHealthResponseDto {
  activeMode: string;
  providers: AdminProviderHealthDto[];
  allHealthy: boolean;
  checkedAt: Date;
}

export class AdminProvidersStatusResponseDto {
  activeMode: string;
  providers: AdminProviderStatusDto[];
  timestamp: Date;
}
