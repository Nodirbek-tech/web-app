import { BadRequestException, Injectable } from '@nestjs/common';
import { OrderStatus } from '@prisma/client';

const VALID_TRANSITIONS: Record<string, string[]> = {
  [OrderStatus.PENDING_PAYMENT]: [OrderStatus.PAID, OrderStatus.CANCELLED],
  [OrderStatus.PAID]: [
    OrderStatus.FULFILLING,
    OrderStatus.REFUND_REQUIRED,
    OrderStatus.CANCELLED,
  ],
  [OrderStatus.FULFILLING]: [OrderStatus.COMPLETED, OrderStatus.FAILED],
  [OrderStatus.FAILED]: [OrderStatus.FULFILLING, OrderStatus.REFUND_REQUIRED],
  [OrderStatus.REFUND_REQUIRED]: [OrderStatus.CANCELLED],
  [OrderStatus.COMPLETED]: [],
  [OrderStatus.CANCELLED]: [],
};

@Injectable()
export class OrderStatusService {
  canTransition(from: OrderStatus, to: OrderStatus): boolean {
    return VALID_TRANSITIONS[from as string]?.includes(to as string) ?? false;
  }

  assertCanTransition(from: OrderStatus, to: OrderStatus): void {
    if (!this.canTransition(from, to)) {
      throw new BadRequestException(
        `Invalid status transition: ${from} → ${to}. ` +
          `Allowed transitions from ${from}: [${(VALID_TRANSITIONS[from as string] ?? []).join(', ') || 'none'}]`,
      );
    }
  }
}
