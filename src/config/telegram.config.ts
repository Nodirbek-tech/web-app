import { registerAs } from '@nestjs/config';

export default registerAs('telegram', () => ({
  botToken: process.env.TELEGRAM_BOT_TOKEN || null,
  providerMode: process.env.TELEGRAM_PROVIDER_MODE || 'mock',
  apiBaseUrl: process.env.TELEGRAM_API_BASE_URL || 'https://api.telegram.org',
  webhookSecret: process.env.TELEGRAM_WEBHOOK_SECRET || null,
  requestTimeoutMs: parseInt(process.env.TELEGRAM_REQUEST_TIMEOUT_MS ?? '10000', 10),
  retryMaxAttempts: parseInt(process.env.TELEGRAM_RETRY_MAX_ATTEMPTS ?? '3', 10),
  // Phase 4 mock fields — kept for backward compat
  mockStarsBalance: parseInt(process.env.TELEGRAM_MOCK_STARS_BALANCE ?? '10000', 10),
  lowBalanceThreshold: parseInt(process.env.TELEGRAM_LOW_BALANCE_THRESHOLD ?? '1000', 10),
  mockForceFailure: process.env.TELEGRAM_MOCK_FORCE_FAILURE === 'true',
  // Phase 12 delivery config
  realDeliveryEnabled: process.env.TELEGRAM_REAL_DELIVERY_ENABLED === 'true',
  starsProvider: process.env.TELEGRAM_STARS_PROVIDER ?? '',
  premiumProvider: process.env.TELEGRAM_PREMIUM_PROVIDER ?? '',
  deliveryTimeoutMs: parseInt(process.env.TELEGRAM_DELIVERY_TIMEOUT_MS ?? '30000', 10),
  deliveryMaxRetries: parseInt(process.env.TELEGRAM_DELIVERY_MAX_RETRIES ?? '5', 10),
  deliveryRateLimitPerMinute: parseInt(process.env.TELEGRAM_RATE_LIMIT_PER_MINUTE ?? '30', 10),
  // Phase 22B delivery provider routing
  deliveryDefaultProvider: process.env.DELIVERY_DEFAULT_PROVIDER ?? 'MOCK',
  // Phase 22B telegram-real provider config
  telegramRealEnabled: process.env.TELEGRAM_REAL_PROVIDER_ENABLED === 'true',
  telegramRealDryRun: process.env.TELEGRAM_REAL_DRY_RUN !== 'false',
  telegramRealProviderName: process.env.TELEGRAM_REAL_PROVIDER_NAME ?? 'Telegram Real Provider',
  telegramRealMaxStarsPerDelivery: parseInt(process.env.TELEGRAM_REAL_MAX_STARS_PER_DELIVERY ?? '1000', 10),
  telegramRealSupportsStars: process.env.TELEGRAM_REAL_SUPPORTS_STARS !== 'false',
  telegramRealSupportsPremium: process.env.TELEGRAM_REAL_SUPPORTS_PREMIUM === 'true',
}));
