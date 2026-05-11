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
}));
