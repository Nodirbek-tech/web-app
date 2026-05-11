export interface TelegramConfig {
  botToken: string | null;
  providerMode: 'mock' | 'real';
  apiBaseUrl: string;
  webhookSecret: string | null;
  requestTimeoutMs: number;
  retryMaxAttempts: number;
  // Phase 4 compat
  mockStarsBalance: number;
  lowBalanceThreshold: number;
  mockForceFailure: boolean;
}
