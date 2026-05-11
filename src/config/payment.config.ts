import { registerAs } from '@nestjs/config';

export default registerAs('payment', () => ({
  providerMode: process.env.PAYMENT_PROVIDER_MODE || 'mock',
  sessionTtlMinutes: parseInt(process.env.PAYMENT_SESSION_TTL_MINUTES || '30', 10),
  payme: {
    merchantId: process.env.PAYME_MERCHANT_ID || '',
    secretKey: process.env.PAYME_SECRET_KEY || '',
    testSecretKey: process.env.PAYME_TEST_SECRET_KEY || '',
    testMode: process.env.PAYME_TEST_MODE === 'true',
    checkoutBaseUrl: process.env.PAYME_CHECKOUT_URL || 'https://checkout.paycom.uz',
  },
  click: {
    serviceId: process.env.CLICK_SERVICE_ID ? parseInt(process.env.CLICK_SERVICE_ID, 10) : 0,
    merchantId: process.env.CLICK_MERCHANT_ID ? parseInt(process.env.CLICK_MERCHANT_ID, 10) : 0,
    secretKey: process.env.CLICK_SECRET_KEY || '',
    checkoutBaseUrl: process.env.CLICK_CHECKOUT_URL || 'https://my.click.uz/services/pay',
  },
}));
