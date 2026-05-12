import { Injectable, Logger } from '@nestjs/common';
import { InventoryReservationStatus, ProductType } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { InventoryService } from './inventory.service';

export interface ReservationResult {
  success: boolean;
  skipped?: boolean;
  reservationId?: string;
  reason?: string;
}

@Injectable()
export class InventoryReservationService {
  private readonly logger = new Logger(InventoryReservationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly inventoryService: InventoryService,
  ) {}

  /**
   * Attempt to reserve Stars inventory for a confirmed-paid order.
   * Idempotent: returns existing reservation if orderId already has one.
   * Premium orders are skipped in Phase 18A (returns success with skipped=true).
   */
  async reserveForPaidOrder(orderId: string): Promise<ReservationResult> {
    this.logger.log(`[Reservation] Starting for order ${orderId}`);

    // ── Idempotency: return existing reservation if already processed ──────────
    const existing = await this.prisma.inventoryReservation.findUnique({
      where: { orderId },
    });

    if (existing) {
      if (existing.status === InventoryReservationStatus.RESERVED) {
        this.logger.log(`[Reservation] Already RESERVED for order ${orderId} — idempotent skip (id=${existing.id})`);
        return { success: true, skipped: true, reservationId: existing.id };
      }
      if (existing.status === InventoryReservationStatus.FAILED) {
        this.logger.warn(`[Reservation] Previous attempt FAILED for order ${orderId}: ${existing.reason}`);
        return { success: false, reason: existing.reason ?? 'Previous reservation failed' };
      }
    }

    // ── Load order + product ───────────────────────────────────────────────────
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { product: true },
    });

    if (!order) {
      return { success: false, reason: `Order ${orderId} not found` };
    }

    // ── PREMIUM: skip Stars reservation in Phase 18A ───────────────────────────
    if (order.product.type === ProductType.TELEGRAM_PREMIUM) {
      this.logger.log(`[Reservation] Premium reservation skipped in Phase 18A for order ${orderId}`);
      return { success: true, skipped: true, reason: 'Premium reservation skipped in Phase 18A' };
    }

    // ── STARS: determine quantity ──────────────────────────────────────────────
    const quantity = order.product.amount ?? order.quantity;
    if (!quantity || quantity <= 0) {
      const reason = `Invalid Stars quantity (${quantity}) for order ${orderId}`;
      await this.createFailedReservation(orderId, 0, reason);
      return { success: false, reason };
    }

    // ── Find best inventory account ────────────────────────────────────────────
    const account = await this.inventoryService.findBestAccountForReservation(quantity);
    if (!account) {
      const reason = `Insufficient inventory: need ${quantity} Stars, no active account available`;
      this.logger.warn(`[Reservation] ${reason} for order ${orderId}`);
      await this.createFailedReservation(orderId, quantity, reason);
      return { success: false, reason };
    }

    // ── Attempt to reserve via InventoryService (atomic in its own txn) ────────
    try {
      await this.inventoryService.reserveStars(account.id, quantity, 'ORDER', orderId);
    } catch (err) {
      const reason = (err as Error).message;
      this.logger.warn(`[Reservation] reserveStars failed for order ${orderId}: ${reason}`);
      await this.createFailedReservation(orderId, quantity, reason);
      return { success: false, reason };
    }

    // ── Record the reservation (unique constraint guards against double-booking) ─
    try {
      const reservation = await this.prisma.inventoryReservation.create({
        data: {
          orderId,
          inventoryAccountId: account.id,
          quantity,
          status: InventoryReservationStatus.RESERVED,
        },
      });
      this.logger.log(
        `[Reservation] SUCCESS for order ${orderId} — reservationId=${reservation.id} account=${account.id} quantity=${quantity}`,
      );
      return { success: true, reservationId: reservation.id };
    } catch (createErr: unknown) {
      // Unique-constraint violation: a concurrent call won the race.
      // We already moved stars to reserved in the ledger — release them back.
      const errMsg = (createErr as Error).message ?? '';
      const isUniqueViolation =
        errMsg.includes('Unique constraint') ||
        errMsg.includes('unique constraint') ||
        errMsg.includes('P2002');

      if (isUniqueViolation) {
        this.logger.warn(
          `[Reservation] Race condition on order ${orderId} — releasing duplicate ledger entry`,
        );
        try {
          await this.inventoryService.releaseStars(account.id, quantity, 'ORDER', orderId);
        } catch (releaseErr) {
          this.logger.error(
            `[Reservation] Failed to release duplicate reservation for order ${orderId}: ${(releaseErr as Error).message}`,
          );
        }
        const winner = await this.prisma.inventoryReservation.findUnique({ where: { orderId } });
        if (winner?.status === InventoryReservationStatus.RESERVED) {
          return { success: true, skipped: true, reservationId: winner.id };
        }
      }

      throw createErr;
    }
  }

  async getReservationForOrder(orderId: string) {
    return this.prisma.inventoryReservation.findUnique({ where: { orderId } });
  }

  async hasReservation(orderId: string): Promise<boolean> {
    const r = await this.prisma.inventoryReservation.findUnique({
      where: { orderId },
      select: { status: true },
    });
    return r?.status === InventoryReservationStatus.RESERVED;
  }

  private async createFailedReservation(orderId: string, quantity: number, reason: string): Promise<void> {
    try {
      await this.prisma.inventoryReservation.create({
        data: { orderId, quantity, status: InventoryReservationStatus.FAILED, reason },
      });
    } catch {
      // Already exists due to a race — ignore, outcome is the same
    }
  }
}
