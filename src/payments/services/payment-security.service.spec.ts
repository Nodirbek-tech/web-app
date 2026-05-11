import { Test } from '@nestjs/testing';
import { PaymentSecurityService } from './payment-security.service';
import { PrismaService } from '../../database/prisma.service';

describe('PaymentSecurityService', () => {
  let service: PaymentSecurityService;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        PaymentSecurityService,
        {
          provide: PrismaService,
          useValue: {
            webhookLog: {
              create: jest.fn().mockResolvedValue({ id: 'whl_001' }),
              update: jest.fn().mockResolvedValue({}),
            },
          },
        },
      ],
    }).compile();

    service = module.get(PaymentSecurityService);
  });

  describe('validateAmount', () => {
    it('returns true when amounts match exactly', () => {
      expect(service.validateAmount(50000, 50000)).toBe(true);
    });

    it('returns true within tolerance', () => {
      expect(service.validateAmount(50001, 50000, 1)).toBe(true);
    });

    it('returns false on mismatch exceeding tolerance', () => {
      expect(service.validateAmount(49000, 50000)).toBe(false);
    });

    it('returns false on amount mismatch with no tolerance', () => {
      expect(service.validateAmount(50001, 50000, 0)).toBe(false);
    });
  });

  describe('validateAmountTiyin', () => {
    it('returns true when tiyin equals UZS * 100', () => {
      expect(service.validateAmountTiyin(5000000, 50000)).toBe(true);
    });

    it('returns false on tiyin mismatch', () => {
      expect(service.validateAmountTiyin(4900000, 50000)).toBe(false);
    });
  });

  describe('logSuspicious', () => {
    it('does not throw when logging a suspicious event', () => {
      expect(() =>
        service.logSuspicious('amount_mismatch', 'txn_001', '127.0.0.1', 'expected=50000 received=49000'),
      ).not.toThrow();
    });
  });
});
