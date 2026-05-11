import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { PaymeSignatureService } from './payme-signature.service';

describe('PaymeSignatureService', () => {
  let service: PaymeSignatureService;
  const SECRET_KEY = 'test_payme_secret';
  const MERCHANT_ID = 'test_merchant_123';

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        PaymeSignatureService,
        {
          provide: ConfigService,
          useValue: {
            get: (key: string, def?: unknown) => {
              const map: Record<string, unknown> = {
                'payment.payme.secretKey': SECRET_KEY,
                'payment.payme.testSecretKey': 'test_secret',
                'payment.payme.testMode': false,
                'payment.payme.merchantId': MERCHANT_ID,
                'payment.payme.checkoutBaseUrl': 'https://checkout.paycom.uz',
              };
              return map[key] ?? def;
            },
          },
        },
      ],
    }).compile();

    service = module.get(PaymeSignatureService);
  });

  describe('validateBasicAuth', () => {
    it('accepts valid Basic Auth with correct secret key', () => {
      const encoded = Buffer.from(`Paycom:${SECRET_KEY}`).toString('base64');
      expect(service.validateBasicAuth(`Basic ${encoded}`)).toBe(true);
    });

    it('rejects wrong secret key', () => {
      const encoded = Buffer.from('Paycom:wrong_secret').toString('base64');
      expect(service.validateBasicAuth(`Basic ${encoded}`)).toBe(false);
    });

    it('rejects wrong login prefix', () => {
      const encoded = Buffer.from(`Admin:${SECRET_KEY}`).toString('base64');
      expect(service.validateBasicAuth(`Basic ${encoded}`)).toBe(false);
    });

    it('rejects missing Authorization header', () => {
      expect(service.validateBasicAuth(undefined)).toBe(false);
    });

    it('rejects empty string', () => {
      expect(service.validateBasicAuth('')).toBe(false);
    });

    it('rejects Bearer scheme instead of Basic', () => {
      const encoded = Buffer.from(`Paycom:${SECRET_KEY}`).toString('base64');
      expect(service.validateBasicAuth(`Bearer ${encoded}`)).toBe(false);
    });

    it('rejects malformed base64', () => {
      expect(service.validateBasicAuth('Basic not_valid_base64!!!')).toBe(false);
    });
  });

  describe('getCheckoutUrl', () => {
    it('builds correct checkout URL', () => {
      const url = service.getCheckoutUrl('SP-001', 1000000); // 10000 UZS * 100 = 1000000 tiyin
      expect(url).toContain(MERCHANT_ID);
      expect(url).toContain('amount=1000000');
      expect(url).toContain('SP-001');
    });
  });
});
