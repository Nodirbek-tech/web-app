import { plainToInstance } from 'class-transformer';
import { IsEnum, IsNumber, IsOptional, IsString, validateSync } from 'class-validator';

enum Environment {
  Development = 'development',
  Production = 'production',
  Test = 'test',
}

enum TelegramProviderModeEnv {
  Mock = 'mock',
  Real = 'real',
}

enum PaymentProviderModeEnv {
  Mock = 'mock',
  Payme = 'payme',
  Click = 'click',
  Multi = 'multi',
}

class EnvironmentVariables {
  @IsString()
  DATABASE_URL: string;

  @IsNumber()
  PORT: number;

  @IsEnum(Environment)
  NODE_ENV: Environment;

  @IsString()
  JWT_SECRET: string;

  @IsString()
  JWT_EXPIRES_IN: string;

  @IsString()
  ADMIN_EMAIL: string;

  @IsString()
  ADMIN_PASSWORD: string;

  @IsOptional()
  @IsEnum(TelegramProviderModeEnv, {
    message: 'TELEGRAM_PROVIDER_MODE must be "mock" or "real"',
  })
  TELEGRAM_PROVIDER_MODE?: TelegramProviderModeEnv;

  @IsOptional()
  @IsString()
  TELEGRAM_BOT_TOKEN?: string;

  @IsOptional()
  @IsString()
  TELEGRAM_API_BASE_URL?: string;

  @IsOptional()
  @IsString()
  TELEGRAM_WEBHOOK_SECRET?: string;

  @IsOptional()
  @IsEnum(PaymentProviderModeEnv, {
    message: 'PAYMENT_PROVIDER_MODE must be "mock", "payme", "click", or "multi"',
  })
  PAYMENT_PROVIDER_MODE?: PaymentProviderModeEnv;

  @IsOptional()
  @IsString()
  PAYME_MERCHANT_ID?: string;

  @IsOptional()
  @IsString()
  PAYME_SECRET_KEY?: string;

  @IsOptional()
  @IsString()
  PAYME_TEST_SECRET_KEY?: string;

  @IsOptional()
  @IsString()
  CLICK_SERVICE_ID?: string;

  @IsOptional()
  @IsString()
  CLICK_MERCHANT_ID?: string;

  @IsOptional()
  @IsString()
  CLICK_SECRET_KEY?: string;

  @IsOptional()
  @IsString()
  PAYMENT_SESSION_TTL_MINUTES?: string;

  // Phase 12: delivery config
  @IsOptional()
  @IsString()
  TELEGRAM_REAL_DELIVERY_ENABLED?: string;

  @IsOptional()
  @IsString()
  TELEGRAM_STARS_PROVIDER?: string;

  @IsOptional()
  @IsString()
  TELEGRAM_PREMIUM_PROVIDER?: string;

  @IsOptional()
  @IsString()
  TELEGRAM_DELIVERY_TIMEOUT_MS?: string;

  @IsOptional()
  @IsString()
  TELEGRAM_DELIVERY_MAX_RETRIES?: string;

  @IsOptional()
  @IsString()
  TELEGRAM_RATE_LIMIT_PER_MINUTE?: string;
}

export function validateConfig(config: Record<string, unknown>) {
  const validatedConfig = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });

  const errors = validateSync(validatedConfig, {
    skipMissingProperties: false,
  });

  if (errors.length > 0) {
    const messages = errors
      .map((e) => Object.values(e.constraints || {}).join(', '))
      .join('\n');
    throw new Error(`Configuration validation failed:\n${messages}`);
  }

  // Fail fast: real Telegram mode requires a bot token
  if (
    validatedConfig.TELEGRAM_PROVIDER_MODE === TelegramProviderModeEnv.Real &&
    !validatedConfig.TELEGRAM_BOT_TOKEN
  ) {
    throw new Error(
      'Configuration validation failed:\nTELEGRAM_BOT_TOKEN is required when TELEGRAM_PROVIDER_MODE=real',
    );
  }

  // Fail fast: Payme mode requires merchant ID and secret key
  const paymentMode = validatedConfig.PAYMENT_PROVIDER_MODE;
  if (paymentMode === PaymentProviderModeEnv.Payme || paymentMode === PaymentProviderModeEnv.Multi) {
    if (!validatedConfig.PAYME_MERCHANT_ID || !validatedConfig.PAYME_SECRET_KEY) {
      throw new Error(
        'Configuration validation failed:\nPAYME_MERCHANT_ID and PAYME_SECRET_KEY are required when PAYMENT_PROVIDER_MODE includes payme',
      );
    }
  }

  // Fail fast: Click mode requires service ID, merchant ID, and secret key
  if (paymentMode === PaymentProviderModeEnv.Click || paymentMode === PaymentProviderModeEnv.Multi) {
    if (!validatedConfig.CLICK_SERVICE_ID || !validatedConfig.CLICK_MERCHANT_ID || !validatedConfig.CLICK_SECRET_KEY) {
      throw new Error(
        'Configuration validation failed:\nCLICK_SERVICE_ID, CLICK_MERCHANT_ID, and CLICK_SECRET_KEY are required when PAYMENT_PROVIDER_MODE includes click',
      );
    }
  }

  return validatedConfig;
}
