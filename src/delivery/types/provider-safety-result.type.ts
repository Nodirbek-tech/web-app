export type ProviderSafetyResult = {
  providerAccountId: string;
  safetyStatus: string;
  routable: boolean;
  exclusionReason?: string;

  failureCount: number;
  consecutiveFailures: number;
  successCount: number;

  lastFailureAt: Date | null;
  lastSuccessAt: Date | null;

  cooldownUntil: Date | null;
  cooldownActive: boolean;

  circuitOpenedAt: Date | null;
  circuitReason: string | null;

  requestsLastMinute: number;
  requestsLastHour: number;

  lastRequestAt: Date | null;
};
