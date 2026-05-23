import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
  InventoryAccount,
  InventoryLedgerEntry,
  InventoryLedgerEntryType,
  InventoryReservationStatus,
  OrderStatus,
} from '@prisma/client';
import { PrismaService } from '../database/prisma.service';

export interface ReconciliationWarning {
  severity: 'CRITICAL' | 'WARNING' | 'INFO';
  code: string;
  message: string;
  context?: Record<string, unknown>;
}

@Injectable()
export class InventoryReconciliationService {
  private readonly logger = new Logger(InventoryReconciliationService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getReconciliationSummary() {
    const generatedAt = new Date();

    const [accounts, reservationGroups, ledgerCount] = await Promise.all([
      this.prisma.inventoryAccount.findMany(),
      this.prisma.inventoryReservation.groupBy({
        by: ['status'],
        _count: { id: true },
      }),
      this.prisma.inventoryLedgerEntry.count(),
    ]);

    const [accountRec, duplicates] = await Promise.all([
      this._computeAccountReconciliation(accounts),
      this._detectDuplicateLedgerReferences(),
    ]);

    const balanceMismatchCount = accountRec.filter(a => a.reservedMismatch || a.deliveredMismatch).length;
    const hasNegativeBalance = accounts.some(
      a => a.availableStars < 0 || a.reservedStars < 0 || a.deliveredStars < 0,
    );

    const totalReservations = reservationGroups.reduce((sum, r) => sum + r._count.id, 0);
    const criticalCount = (hasNegativeBalance ? 1 : 0) + duplicates.length;
    const warningsCount = criticalCount + (balanceMismatchCount > 0 ? 1 : 0);

    return {
      accountsChecked: accounts.length,
      reservationsChecked: totalReservations,
      ledgerEntriesChecked: ledgerCount,
      warningsCount,
      criticalCount,
      duplicateReferenceCount: duplicates.length,
      inconsistentReservationsCount: balanceMismatchCount,
      balanceMismatchCount,
      healthy: criticalCount === 0 && balanceMismatchCount === 0,
      generatedAt,
    };
  }

  async getAccountReconciliation() {
    const accounts = await this.prisma.inventoryAccount.findMany({ orderBy: { createdAt: 'asc' } });
    return this._computeAccountReconciliation(accounts);
  }

  async getOrderReconciliation(orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        product: { select: { id: true, type: true, title: true, amount: true } },
        inventoryReservation: true,
      },
    });

    if (!order) throw new NotFoundException(`Order ${orderId} not found`);
    if (!order.product) throw new NotFoundException(`Order ${orderId} has no product`);

    const ledgerEntries = await this.prisma.inventoryLedgerEntry.findMany({
      where: { referenceType: 'ORDER', referenceId: orderId },
      orderBy: { createdAt: 'asc' },
    });

    const res = order.inventoryReservation;
    const warnings: ReconciliationWarning[] = [];

    const deliverEntries = ledgerEntries.filter(e => e.type === InventoryLedgerEntryType.DELIVER);
    const releaseEntries = ledgerEntries.filter(e => e.type === InventoryLedgerEntryType.RELEASE);
    const reserveEntries = ledgerEntries.filter(e => e.type === InventoryLedgerEntryType.RESERVE);

    if (order.status === OrderStatus.PAID && !res) {
      warnings.push({ severity: 'WARNING', code: 'MISSING_RESERVATION', message: 'PAID order has no inventory reservation' });
    }

    if (deliverEntries.length > 1) {
      warnings.push({
        severity: 'CRITICAL',
        code: 'DUPLICATE_DELIVER_LEDGER',
        message: `${deliverEntries.length} DELIVER entries found (expected ≤1)`,
        context: { count: deliverEntries.length },
      });
    }
    if (releaseEntries.length > 1) {
      warnings.push({
        severity: 'CRITICAL',
        code: 'DUPLICATE_RELEASE_LEDGER',
        message: `${releaseEntries.length} RELEASE entries found (expected ≤1)`,
        context: { count: releaseEntries.length },
      });
    }

    if (deliverEntries.length > 0 && releaseEntries.length > 0) {
      const lastDeliver = deliverEntries[deliverEntries.length - 1].createdAt;
      const lastRelease = releaseEntries[releaseEntries.length - 1].createdAt;
      if (lastDeliver > lastRelease) {
        warnings.push({ severity: 'CRITICAL', code: 'DELIVER_AFTER_RELEASE', message: 'DELIVER ledger entry exists after RELEASE — idempotency violation' });
      } else {
        warnings.push({ severity: 'CRITICAL', code: 'RELEASE_AFTER_DELIVER', message: 'RELEASE ledger entry exists after DELIVER — idempotency violation' });
      }
    }

    if (res) {
      if (res.status === InventoryReservationStatus.RESERVED && order.status === OrderStatus.COMPLETED) {
        warnings.push({ severity: 'WARNING', code: 'COMPLETED_ORDER_NOT_DELIVERED', message: 'Order COMPLETED but reservation is still RESERVED' });
      }
      if (res.status === InventoryReservationStatus.DELIVERED && order.status !== OrderStatus.COMPLETED) {
        warnings.push({ severity: 'WARNING', code: 'DELIVERED_ORDER_NOT_COMPLETED', message: `Reservation DELIVERED but order is ${order.status}` });
      }
      if (res.status === InventoryReservationStatus.RELEASED && order.status === OrderStatus.COMPLETED) {
        warnings.push({ severity: 'WARNING', code: 'RELEASED_RESERVATION_COMPLETED_ORDER', message: 'Reservation RELEASED but order is COMPLETED' });
      }
      if (res.status !== InventoryReservationStatus.FAILED && ledgerEntries.length === 0) {
        warnings.push({ severity: 'WARNING', code: 'MISSING_LEDGER_ENTRIES', message: 'Reservation exists but no ledger entries found for this order' });
      }
      if (res.status === InventoryReservationStatus.DELIVERED && deliverEntries.length === 0) {
        warnings.push({ severity: 'WARNING', code: 'MISSING_DELIVER_LEDGER', message: 'Reservation is DELIVERED but no DELIVER ledger entry found' });
      }
      if (res.status === InventoryReservationStatus.RELEASED && releaseEntries.length === 0) {
        warnings.push({ severity: 'WARNING', code: 'MISSING_RELEASE_LEDGER', message: 'Reservation is RELEASED but no RELEASE ledger entry found' });
      }
      if (order.product.amount && res.quantity !== order.product.amount) {
        warnings.push({
          severity: 'WARNING',
          code: 'QUANTITY_MISMATCH',
          message: `Reservation quantity (${res.quantity}) ≠ product amount (${order.product.amount})`,
        });
      }
    }

    const intraOrderDuplicates = this._findIntraOrderDuplicates(ledgerEntries);
    if (intraOrderDuplicates.length > 0) {
      warnings.push({
        severity: 'CRITICAL',
        code: 'DUPLICATE_LEDGER_REFERENCE',
        message: `${intraOrderDuplicates.length} intra-order duplicate ledger entry group(s) detected`,
        context: { duplicates: intraOrderDuplicates },
      });
    }

    return {
      order: {
        id: order.id,
        orderNumber: order.orderNumber,
        status: order.status,
        productType: order.product.type,
        productTitle: order.product.title,
        productAmount: order.product.amount,
        createdAt: order.createdAt,
        paidAt: order.paidAt,
        fulfilledAt: order.fulfilledAt,
        failedReason: order.failedReason,
      },
      reservation: res
        ? {
            id: res.id,
            status: res.status,
            quantity: res.quantity,
            inventoryAccountId: res.inventoryAccountId,
            deliveredAt: res.deliveredAt,
            releasedAt: res.releasedAt,
            createdAt: res.createdAt,
          }
        : null,
      ledgerEntries: ledgerEntries.map(e => ({
        id: e.id,
        type: e.type,
        amount: e.amount,
        referenceType: e.referenceType,
        referenceId: e.referenceId,
        inventoryAccountId: e.inventoryAccountId,
        createdAt: e.createdAt,
      })),
      idempotencyDiagnostics: {
        reserveCount: reserveEntries.length,
        deliverCount: deliverEntries.length,
        releaseCount: releaseEntries.length,
        duplicateDeliverMovements: deliverEntries.length > 1,
        duplicateReleaseMovements: releaseEntries.length > 1,
        deliverAndReleaseCoexist: deliverEntries.length > 0 && releaseEntries.length > 0,
      },
      warnings,
      warningsCount: warnings.length,
      reconciliationStatus:
        warnings.some(w => w.severity === 'CRITICAL')
          ? 'CRITICAL'
          : warnings.some(w => w.severity === 'WARNING')
            ? 'WARNING'
            : 'OK',
    };
  }

  async getWarnings() {
    const generatedAt = new Date();
    const stuckThreshold = new Date(Date.now() - 30 * 60 * 1000);

    const [
      negAvailable,
      negReserved,
      negDelivered,
      dupDelivers,
      dupReleases,
      deliveredMismatches,
      stuckReservations,
      accounts,
    ] = await Promise.all([
      this.prisma.inventoryAccount.findMany({ where: { availableStars: { lt: 0 } }, take: 20 }),
      this.prisma.inventoryAccount.findMany({ where: { reservedStars: { lt: 0 } }, take: 20 }),
      this.prisma.inventoryAccount.findMany({ where: { deliveredStars: { lt: 0 } }, take: 20 }),
      this._detectDuplicatesByType(InventoryLedgerEntryType.DELIVER),
      this._detectDuplicatesByType(InventoryLedgerEntryType.RELEASE),
      this.prisma.inventoryReservation.findMany({
        where: {
          status: InventoryReservationStatus.DELIVERED,
          order: { status: { not: OrderStatus.COMPLETED } },
        },
        include: { order: { select: { id: true, orderNumber: true, status: true } } },
        take: 50,
      }),
      this.prisma.inventoryReservation.findMany({
        where: { status: InventoryReservationStatus.RESERVED, createdAt: { lt: stuckThreshold } },
        include: { order: { select: { id: true, orderNumber: true } } },
        take: 50,
      }),
      this.prisma.inventoryAccount.findMany(),
    ]);

    const accountRec = await this._computeAccountReconciliation(accounts);

    const critical: ReconciliationWarning[] = [];
    const warning: ReconciliationWarning[] = [];
    const info: ReconciliationWarning[] = [];

    for (const account of negAvailable) {
      critical.push({
        severity: 'CRITICAL',
        code: 'NEGATIVE_AVAILABLE_BALANCE',
        message: `Account "${account.name}" availableStars=${account.availableStars}`,
        context: { accountId: account.id, value: account.availableStars },
      });
    }
    for (const account of negReserved) {
      critical.push({
        severity: 'CRITICAL',
        code: 'NEGATIVE_RESERVED_BALANCE',
        message: `Account "${account.name}" reservedStars=${account.reservedStars}`,
        context: { accountId: account.id, value: account.reservedStars },
      });
    }
    for (const account of negDelivered) {
      critical.push({
        severity: 'CRITICAL',
        code: 'NEGATIVE_DELIVERED_BALANCE',
        message: `Account "${account.name}" deliveredStars=${account.deliveredStars}`,
        context: { accountId: account.id, value: account.deliveredStars },
      });
    }

    for (const dup of dupDelivers) {
      critical.push({
        severity: 'CRITICAL',
        code: 'DUPLICATE_DELIVER_MOVEMENTS',
        message: `Duplicate DELIVER entries for reference ${dup.referenceId} (count=${dup._count.id})`,
        context: { referenceId: dup.referenceId, count: dup._count.id },
      });
    }
    for (const dup of dupReleases) {
      critical.push({
        severity: 'CRITICAL',
        code: 'DUPLICATE_RELEASE_MOVEMENTS',
        message: `Duplicate RELEASE entries for reference ${dup.referenceId} (count=${dup._count.id})`,
        context: { referenceId: dup.referenceId, count: dup._count.id },
      });
    }

    for (const acc of accountRec) {
      if (acc.reservedMismatch) {
        warning.push({
          severity: 'WARNING',
          code: 'RESERVED_BALANCE_MISMATCH',
          message: `Account "${acc.name}" reservedStars mismatch (stored=${acc.reservedStars}, expected=${acc.expectedReservedStars})`,
          context: { accountId: acc.accountId, stored: acc.reservedStars, expected: acc.expectedReservedStars },
        });
      }
      if (acc.deliveredMismatch) {
        warning.push({
          severity: 'WARNING',
          code: 'DELIVERED_BALANCE_MISMATCH',
          message: `Account "${acc.name}" deliveredStars mismatch (stored=${acc.deliveredStars}, expected=${acc.expectedDeliveredStars})`,
          context: { accountId: acc.accountId, stored: acc.deliveredStars, expected: acc.expectedDeliveredStars },
        });
      }
    }

    for (const res of deliveredMismatches) {
      warning.push({
        severity: 'WARNING',
        code: 'RESERVATION_ORDER_STATUS_MISMATCH',
        message: `Reservation DELIVERED but order ${res.order.orderNumber} is ${res.order.status}`,
        context: { orderId: res.orderId, reservationId: res.id, orderStatus: res.order.status },
      });
    }

    for (const res of stuckReservations) {
      info.push({
        severity: 'INFO',
        code: 'OLD_RESERVED_RESERVATION',
        message: `Order ${res.order.orderNumber} stuck RESERVED for ${Math.floor((Date.now() - res.createdAt.getTime()) / 60000)} min`,
        context: {
          orderId: res.orderId,
          reservationId: res.id,
          ageMinutes: Math.floor((Date.now() - res.createdAt.getTime()) / 60000),
        },
      });
    }

    return {
      critical,
      warning,
      info,
      totals: {
        criticalCount: critical.length,
        warningCount: warning.length,
        infoCount: info.length,
        total: critical.length + warning.length + info.length,
      },
      healthy: critical.length === 0 && warning.length === 0,
      generatedAt,
    };
  }

  async runFullReconciliation() {
    this.logger.log('[Reconciliation] Starting full reconciliation run');
    const generatedAt = new Date();

    const [summary, accountRec, warningGroups] = await Promise.all([
      this.getReconciliationSummary(),
      this.getAccountReconciliation(),
      this.getWarnings(),
    ]);

    if (warningGroups.critical.length > 0) {
      this.logger.warn(`[Reconciliation] ${warningGroups.critical.length} CRITICAL issue(s) detected`);
    }
    if (warningGroups.warning.length > 0) {
      this.logger.warn(`[Reconciliation] ${warningGroups.warning.length} WARNING(s) detected`);
    }

    this.logger.log(
      `[Reconciliation] Complete — healthy=${summary.healthy} critical=${summary.criticalCount} warnings=${summary.warningsCount}`,
    );

    return { generatedAt, summary, accounts: accountRec, warnings: warningGroups };
  }

  private async _computeAccountReconciliation(accounts: InventoryAccount[]) {
    const [reservedGroups, deliveredGroups] = await Promise.all([
      this.prisma.inventoryReservation.groupBy({
        by: ['inventoryAccountId'],
        where: { status: InventoryReservationStatus.RESERVED, inventoryAccountId: { not: null } },
        _sum: { quantity: true },
      }),
      this.prisma.inventoryReservation.groupBy({
        by: ['inventoryAccountId'],
        where: { status: InventoryReservationStatus.DELIVERED, inventoryAccountId: { not: null } },
        _sum: { quantity: true },
      }),
    ]);

    const reservedMap = new Map<string, number>();
    for (const row of reservedGroups) {
      if (row.inventoryAccountId) reservedMap.set(row.inventoryAccountId, row._sum.quantity ?? 0);
    }

    const deliveredMap = new Map<string, number>();
    for (const row of deliveredGroups) {
      if (row.inventoryAccountId) deliveredMap.set(row.inventoryAccountId, row._sum.quantity ?? 0);
    }

    return accounts.map(account => {
      const expectedReservedStars = reservedMap.get(account.id) ?? 0;
      const expectedDeliveredStars = deliveredMap.get(account.id) ?? 0;
      const reservedMismatch = account.reservedStars !== expectedReservedStars;
      const deliveredMismatch = account.deliveredStars !== expectedDeliveredStars;

      const warnings: string[] = [];
      if (account.availableStars < 0) warnings.push('NEGATIVE_AVAILABLE_BALANCE');
      if (account.reservedStars < 0) warnings.push('NEGATIVE_RESERVED_BALANCE');
      if (account.deliveredStars < 0) warnings.push('NEGATIVE_DELIVERED_BALANCE');
      if (reservedMismatch) warnings.push('RESERVED_BALANCE_MISMATCH');
      if (deliveredMismatch) warnings.push('DELIVERED_BALANCE_MISMATCH');

      return {
        accountId: account.id,
        name: account.name,
        providerType: account.providerType,
        status: account.status,
        availableStars: account.availableStars,
        reservedStars: account.reservedStars,
        deliveredStars: account.deliveredStars,
        expectedReservedStars,
        expectedDeliveredStars,
        reservedMismatch,
        deliveredMismatch,
        warnings,
      };
    });
  }

  private async _detectDuplicateLedgerReferences() {
    const grouped = await this.prisma.inventoryLedgerEntry.groupBy({
      by: ['referenceType', 'referenceId', 'type', 'inventoryAccountId'],
      where: { referenceId: { not: null } },
      _count: { id: true },
      _sum: { amount: true },
    });
    return grouped.filter(r => r._count.id > 1).slice(0, 50);
  }

  private async _detectDuplicatesByType(type: InventoryLedgerEntryType) {
    const grouped = await this.prisma.inventoryLedgerEntry.groupBy({
      by: ['referenceType', 'referenceId', 'inventoryAccountId'],
      where: { referenceId: { not: null }, type },
      _count: { id: true },
    });
    return grouped.filter(r => r._count.id > 1);
  }

  private _findIntraOrderDuplicates(
    entries: Pick<InventoryLedgerEntry, 'id' | 'type' | 'amount' | 'inventoryAccountId'>[],
  ): Array<{ key: string; ids: string[]; count: number }> {
    const seen = new Map<string, string[]>();
    for (const entry of entries) {
      const key = `${entry.type}:${entry.inventoryAccountId}:${entry.amount}`;
      const bucket = seen.get(key) ?? [];
      bucket.push(entry.id);
      seen.set(key, bucket);
    }
    return [...seen.entries()]
      .filter(([, ids]) => ids.length > 1)
      .map(([key, ids]) => ({ key, ids, count: ids.length }));
  }
}
