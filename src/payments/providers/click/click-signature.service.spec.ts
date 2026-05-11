import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { ClickSignatureService } from './click-signature.service';
import { ClickWebhookDto } from './click.dto';
import * as crypto from 'crypto';

describe('ClickSignatureService', () => {
  let service: ClickSignatureService;
  const SECRET_KEY = 'test_click_secret';
  const SERVICE_ID = 12345;
  const MERCHANT_ID = 67890;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        ClickSignatureService,
        {
          provide: ConfigService,
          useValue: {
            get: (key: string, def?: unknown) => {
              const map: Record<string, unknown> = {
                'payment.click.secretKey': SECRET_KEY,
                'payment.click.serviceId': SERVICE_ID,
                'payment.click.merchantId': MERCHANT_ID,
                'payment.click.checkoutBaseUrl': 'https://my.click.uz/services/pay',
              };
              return map[key] ?? def;
            },
          },
        },
      ],
    }).compile();

    service = module.get(ClickSignatureService);
  });

  function buildDto(action: number, extraFields: Partial<ClickWebhookDto> = {}): ClickWebhookDto {
    const base: ClickWebhookDto = {
      click_trans_id: 111222333,
      service_id: SERVICE_ID,
      click_paydoc_id: 444555666,
      merchant_trans_id: 'SP-20260510-000001',
      amount: 50000,
      action,
      error: 0,
      error_note: 'Success',
      sign_time: '2026-05-10 12:00:00',
      sign_string: '',
      ...extraFields,
    };
    const raw =
      action === 0
        ? `${base.click_trans_id}${base.service_id}${SECRET_KEY}${base.merchant_trans_id}${base.amount}${base.action}${base.sign_time}`
        : `${base.click_trans_id}${base.service_id}${SECRET_KEY}${base.merchant_trans_id}${base.merchant_prepare_id ?? ''}${base.amount}${base.action}${base.sign_time}`;
    base.sign_string = crypto.createHash('md5').update(raw).digest('hex');
    return base;
  }

  describe('validateSignature', () => {
    it('accepts valid prepare signature (action=0)', () => {
      const dto = buildDto(0);
      expect(service.validateSignature(dto)).toBe(true);
    });

    it('accepts valid complete signature (action=1) with merchant_prepare_id', () => {
      const dto = buildDto(1, { merchant_prepare_id: 999 });
      expect(service.validateSignature(dto)).toBe(true);
    });

    it('rejects tampered sign_string', () => {
      const dto = buildDto(0);
      dto.sign_string = 'aaabbbccc000111222333444555666777';
      expect(service.validateSignature(dto)).toBe(false);
    });

    it('rejects when amount is altered', () => {
      const dto = buildDto(0);
      dto.amount = 99999; // tamper amount after signing
      expect(service.validateSignature(dto)).toBe(false);
    });
  });

  describe('buildSignString', () => {
    it('produces consistent md5 for prepare', () => {
      const dto = buildDto(0);
      const result = service.buildSignString(dto, SECRET_KEY);
      expect(result).toBe(dto.sign_string);
    });

    it('produces consistent md5 for complete', () => {
      const dto = buildDto(1, { merchant_prepare_id: 999 });
      const result = service.buildSignString(dto, SECRET_KEY);
      expect(result).toBe(dto.sign_string);
    });
  });
});
