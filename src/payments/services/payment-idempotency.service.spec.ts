import { Test } from '@nestjs/testing';
import { TransactionStatus } from '@prisma/client';
import { PaymentIdempotencyService } from './payment-idempotency.service';

describe('PaymentIdempotencyService', () => {
  let service: PaymentIdempotencyService;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [PaymentIdempotencyService],
    }).compile();

    service = module.get(PaymentIdempotencyService);
  });

  describe('isTerminalStatus', () => {
    it.each([
      TransactionStatus.SUCCESS,
      TransactionStatus.FAILED,
      TransactionStatus.CANCELLED,
      TransactionStatus.REFUNDED,
      TransactionStatus.EXPIRED,
    ])('%s is terminal', (status) => {
      expect(service.isTerminalStatus(status)).toBe(true);
    });

    it.each([TransactionStatus.PENDING, TransactionStatus.INITIATED])(
      '%s is not terminal',
      (status) => {
        expect(service.isTerminalStatus(status)).toBe(false);
      },
    );
  });

  describe('shouldRejectDuplicate', () => {
    it('rejects duplicate SUCCESS when already SUCCESS', () => {
      expect(service.shouldRejectDuplicate(TransactionStatus.SUCCESS, 'SUCCESS')).toBe(true);
    });

    it('does not reject SUCCESS when PENDING', () => {
      expect(service.shouldRejectDuplicate(TransactionStatus.PENDING, 'SUCCESS')).toBe(false);
    });

    it('rejects duplicate FAILED when already FAILED', () => {
      expect(service.shouldRejectDuplicate(TransactionStatus.FAILED, 'FAILED')).toBe(true);
    });

    it('rejects duplicate CANCELLED when already CANCELLED', () => {
      expect(service.shouldRejectDuplicate(TransactionStatus.CANCELLED, 'CANCELLED')).toBe(true);
    });

    it('does not reject FAILED when PENDING', () => {
      expect(service.shouldRejectDuplicate(TransactionStatus.PENDING, 'FAILED')).toBe(false);
    });
  });

  describe('generateIdempotencyKey', () => {
    it('generates a deterministic key', () => {
      const key = service.generateIdempotencyKey('PAYME', 'txn_abc123', 'SUCCESS');
      expect(key).toBe('PAYME:txn_abc123:SUCCESS');
    });
  });
});
