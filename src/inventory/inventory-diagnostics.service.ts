import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InventoryReservationStatus, OrderStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class InventoryDiagnosticsService {
  private readonly logger = new Logger(InventoryDiagnosticsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getSummary() {
    const [reservationCounts, accountStats, stuckCount, negativeAccounts] = await Promise.all([
      this.prisma.inventoryReservation.groupBy({
        by: ['status'],
        _count: { id: true },
      }),
      this.prisma.inventoryAccount.aggregate({
        _sum: { availableStars: true, reservedStars: true, deliveredStars: true },
        _count: { id: true },
      }),
      this.prisma.inventoryReservation.count({
        where: {
          status: InventoryReservationStatus.RESERVED,
          createdAt: { lt: new Date(Date.now() - 30 * 60 * 1000) },
        },
      }),
      this.prisma.inventoryAccount.count({
        where: { OR: [{ availableStars: { lt: 0 } }, { reservedStars: { lt: 0 } }] },
      }),
    ]);

    const byStatus: Record<string, number> = {
      RESERVED: 0,
      DELIVERED: 0,
      RELEASED: 0,
      FAILED: 0,
    };
    for (const row of reservationCounts) {
      byStatus[row.status] = row._count.id;
    }

    const warnings: string[] = [];
    if (stuckCount > 0) warnings.push(`${stuckCount} stuck RESERVED reservation(s) older than 30 min`);
    if (negativeAccounts > 0) warnings.push(`${negativeAccounts} account(s) with negative balance`);

    return {
      totalReservations: Object.values(byStatus).reduce((a, b) => a + b, 0),
      byStatus,
      stuckReservedCount: stuckCount,
      totals: {
        availableStars: accountStats._sum.availableStars ?? 0,
        reservedStars: accountStats._sum.reservedStars ?? 0,
        deliveredStars: accountStats._sum.deliveredStars ?? 0,
      },
      accountsCount: accountStats._count.id,
      warningsCount: warnings.length,
      warnings,
    };
  }

  async listReservations(filters: {
    status?: string;
    orderId?: string;
    olderThanMinutes?: number;
    page: number;
    limit: number;
  }) {
    const { status, orderId, olderThanMinutes, page, limit } = filters;
    const skip = (page - 1) * limit;

    const where: Prisma.InventoryReservationWhereInput = {};
    if (status) where.status = status as InventoryReservationStatus;
    if (orderId) where.orderId = orderId;
    if (olderThanMinutes !== undefined) {
      where.createdAt = { lt: new Date(Date.now() - olderThanMinutes * 60 * 1000) };
    }

    const [data, total] = await Promise.all([
      this.prisma.inventoryReservation.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          order: {
            select: {
              id: true,
              orderNumber: true,
              status: true,
              product: { select: { id: true, type: true, title: true, amount: true } },
            },
          },
        },
      }),
      this.prisma.inventoryReservation.count({ where }),
    ]);

    return { data, meta: { total, page, limit, pages: Math.ceil(total / limit) } };
  }

  async getStuckReservations(olderThanMinutes = 30) {
    const threshold = new Date(Date.now() - olderThanMinutes * 60 * 1000);

    const reservations = await this.prisma.inventoryReservation.findMany({
      where: { status: InventoryReservationStatus.RESERVED, createdAt: { lt: threshold } },
      orderBy: { createdAt: 'asc' },
      include: {
        order: {
          select: {
            id: true,
            orderNumber: true,
            status: true,
            product: { select: { id: true, type: true, title: true } },
          },
        },
      },
    });

    return reservations.map((r) => ({
      id: r.id,
      orderId: r.orderId,
      orderStatus: r.order.status,
      orderNumber: r.order.orderNumber,
      productType: r.order.product?.type ?? null,
      productName: r.order.product?.title ?? null,
      quantity: r.quantity,
      status: r.status,
      inventoryAccountId: r.inventoryAccountId,
      createdAt: r.createdAt,
      ageMinutes: Math.floor((Date.now() - r.createdAt.getTime()) / 60_000),
      possibleReason: this.classifyStuckReason(r.order.status),
    }));
  }

  async getOrderDiagnostics(orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        product: { select: { id: true, type: true, title: true, amount: true } },
        inventoryReservation: true,
        fulfillmentLogs: { orderBy: { createdAt: 'desc' }, take: 20 },
      },
    });

    if (!order) throw new NotFoundException(`Order ${orderId} not found`);
    if (!order.product) throw new NotFoundException(`Order ${orderId} has no product`);

    const ledgerEntries = await this.prisma.inventoryLedgerEntry.findMany({
      where: { referenceType: 'ORDER', referenceId: orderId },
      orderBy: { createdAt: 'desc' },
    });

    const warnings: string[] = [];
    const res = order.inventoryReservation;

    if (order.status === OrderStatus.PAID && !res) {
      warnings.push('PAID order without inventory reservation');
    }
    if (res?.status === InventoryReservationStatus.RESERVED && order.status === OrderStatus.COMPLETED) {
      warnings.push('Reservation still RESERVED but order is COMPLETED');
    }
    if (res?.status === InventoryReservationStatus.DELIVERED && order.status !== OrderStatus.COMPLETED) {
      warnings.push(`Reservation DELIVERED but order status is ${order.status}`);
    }
    if (res?.status === InventoryReservationStatus.RELEASED && order.status === OrderStatus.COMPLETED) {
      warnings.push('Reservation RELEASED but order is COMPLETED');
    }
    if (res?.status === InventoryReservationStatus.FAILED && order.status === OrderStatus.PAID) {
      warnings.push('Reservation FAILED for PAID order');
    }
    if (res && order.product.amount && res.quantity !== order.product.amount) {
      warnings.push(`Quantity mismatch: reservation=${res.quantity}, product.amount=${order.product.amount}`);
    }
    if (res && ledgerEntries.length === 0) {
      warnings.push('Reservation exists but no ledger entries found for this order');
    }

    return {
      order: {
        id: order.id,
        orderNumber: order.orderNumber,
        status: order.status,
        productType: order.product.type,
        productTitle: order.product.title,
        productAmount: order.product.amount,
        quantity: order.quantity,
        totalAmountUzs: order.totalAmountUzs,
        paidAt: order.paidAt,
        fulfilledAt: order.fulfilledAt,
        failedReason: order.failedReason,
        createdAt: order.createdAt,
      },
      reservation: res
        ? {
            id: res.id,
            status: res.status,
            quantity: res.quantity,
            inventoryAccountId: res.inventoryAccountId,
            reason: res.reason,
            deliveredAt: res.deliveredAt,
            releasedAt: res.releasedAt,
            createdAt: res.createdAt,
          }
        : null,
      fulfillmentLogs: order.fulfillmentLogs,
      ledgerEntries,
      warnings,
      warningsCount: warnings.length,
    };
  }

  async getAccountConsistency() {
    const [accounts, activeReservations] = await Promise.all([
      this.prisma.inventoryAccount.findMany({ orderBy: { createdAt: 'asc' } }),
      this.prisma.inventoryReservation.groupBy({
        by: ['inventoryAccountId'],
        where: { status: InventoryReservationStatus.RESERVED },
        _count: { id: true },
        _sum: { quantity: true },
      }),
    ]);

    const activeMap = new Map<string, { count: number; totalQty: number }>();
    for (const row of activeReservations) {
      if (row.inventoryAccountId) {
        activeMap.set(row.inventoryAccountId, {
          count: row._count.id,
          totalQty: row._sum.quantity ?? 0,
        });
      }
    }

    return accounts.map((account) => {
      const active = activeMap.get(account.id);
      const activeReservedQty = active?.totalQty ?? 0;
      const warnings: string[] = [];

      if (account.availableStars < 0) warnings.push('Negative availableStars');
      if (account.reservedStars < 0) warnings.push('Negative reservedStars');
      if (activeReservedQty !== account.reservedStars) {
        warnings.push(
          `reservedStars mismatch: account.reservedStars=${account.reservedStars}, active reservations total=${activeReservedQty}`,
        );
      }

      return {
        id: account.id,
        name: account.name,
        providerType: account.providerType,
        status: account.status,
        availableStars: account.availableStars,
        reservedStars: account.reservedStars,
        deliveredStars: account.deliveredStars,
        lowBalanceThreshold: account.lowBalanceThreshold,
        activeReservationsCount: active?.count ?? 0,
        activeReservationsTotalQty: activeReservedQty,
        createdAt: account.createdAt,
        updatedAt: account.updatedAt,
        warnings,
        warningsCount: warnings.length,
      };
    });
  }

  async getLedgerDiagnostics() {
    const [totalCount, byType, last20, allGrouped] = await Promise.all([
      this.prisma.inventoryLedgerEntry.count(),
      this.prisma.inventoryLedgerEntry.groupBy({
        by: ['type'],
        _count: { id: true },
        _sum: { amount: true },
      }),
      this.prisma.inventoryLedgerEntry.findMany({
        orderBy: { createdAt: 'desc' },
        take: 20,
        include: { inventoryAccount: { select: { id: true, name: true } } },
      }),
      this.prisma.inventoryLedgerEntry.groupBy({
        by: ['referenceType', 'referenceId', 'type'],
        where: { referenceId: { not: null } },
        _count: { id: true },
      }),
    ]);

    const suspiciousDuplicates = allGrouped
      .filter((r) => r._count.id > 1)
      .slice(0, 50);

    return {
      totalEntries: totalCount,
      byType: byType.map((row) => ({
        type: row.type,
        count: row._count.id,
        totalAmount: row._sum.amount ?? 0,
      })),
      suspiciousDuplicatesCount: suspiciousDuplicates.length,
      suspiciousDuplicates,
      recentEntries: last20,
    };
  }

  private classifyStuckReason(orderStatus: OrderStatus): string {
    switch (orderStatus) {
      case OrderStatus.FULFILLING:
        return 'FULFILLMENT_IN_PROGRESS';
      case OrderStatus.PAID:
        return 'FULFILLMENT_DLQ_OR_STUCK';
      case OrderStatus.FAILED:
        return 'ORDER_FAILED_BUT_RESERVED';
      case OrderStatus.COMPLETED:
        return 'ORDER_COMPLETED_BUT_NOT_DELIVERED';
      default:
        return 'UNKNOWN';
    }
  }
}
