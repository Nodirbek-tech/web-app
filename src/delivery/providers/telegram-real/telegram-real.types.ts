export interface TelegramRealProviderConfig {
  enabled: boolean;
  dryRun: boolean;
  providerName: string;
  maxStarsPerDelivery: number;
  supportsStars: boolean;
  supportsPremium: boolean;
}
