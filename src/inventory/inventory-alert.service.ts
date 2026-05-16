import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InventoryAlertSeverity, InventoryAlertType } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';

const WARNING_THRESHOLD = 1000;
const CRITICAL_THRESHOLD = 300;

@Injectable()
export class InventoryAlertService implements OnModuleInit {
  private readonly logger = new Logger(InventoryAlertService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.runLowBalanceChecks();
  }

  async runLowBalanceChecks(): Promise<{ checked: number; alertsCreated: number; alertsResolved: number }> {
    const accounts = await this.prisma.inventoryAccount.findMany({
      where: { status: 'ACTIVE' },
      select: { id: true, name: true, availableStars: true },
    });

    let alertsCreated = 0;
    let alertsResolved = 0;

    for (const account of accounts) {
      const result = await this.checkAccountBalance(account.id);
      alertsCreated += result.created;
      alertsResolved += result.resolved;
    }

    this.logger.log(
      `Low balance scan complete: checked=${accounts.length} created=${alertsCreated} resolved=${alertsResolved}`,
    );

    return { checked: accounts.length, alertsCreated, alertsResolved };
  }

  async checkAccountBalance(accountId: string): Promise<{ created: number; resolved: number }> {
    const account = await this.prisma.inventoryAccount.findUnique({
      where: { id: accountId },
      select: { id: true, name: true, availableStars: true, status: true },
    });

    if (!account || account.status !== 'ACTIVE') {
      return { created: 0, resolved: 0 };
    }

    let created = 0;
    let resolved = 0;
    const { availableStars } = account;

    // Negative balance check
    if (availableStars < 0) {
      const wasCreated = await this.createAlertIfNeeded({
        accountId: account.id,
        accountName: account.name,
        type: InventoryAlertType.NEGATIVE_BALANCE,
        severity: InventoryAlertSeverity.CRITICAL,
        title: `Negative balance: ${account.name}`,
        message: `Account "${account.name}" has negative available balance: ${availableStars} Stars`,
        currentValue: availableStars,
      });
      if (wasCreated) created++;
    } else {
      const r = await this.resolveAlerts(accountId, InventoryAlertType.NEGATIVE_BALANCE);
      resolved += r;
    }

    // Low balance checks
    if (availableStars <= CRITICAL_THRESHOLD) {
      // Resolve any WARNING-level alert; it is superseded by CRITICAL
      const r = await this.resolveAlertsBySeverity(
        accountId,
        InventoryAlertType.LOW_AVAILABLE_BALANCE,
        InventoryAlertSeverity.WARNING,
      );
      resolved += r;

      const wasCreated = await this.createAlertIfNeeded({
        accountId: account.id,
        accountName: account.name,
        type: InventoryAlertType.LOW_AVAILABLE_BALANCE,
        severity: InventoryAlertSeverity.CRITICAL,
        title: `Critical low balance: ${account.name}`,
        message: `Account "${account.name}" has critically low available balance: ${availableStars} Stars (threshold: ${CRITICAL_THRESHOLD})`,
        threshold: CRITICAL_THRESHOLD,
        currentValue: availableStars,
      });
      if (wasCreated) created++;
    } else if (availableStars <= WARNING_THRESHOLD) {
      // Resolve any CRITICAL alert; balance has recovered above critical threshold
      const r = await this.resolveAlertsBySeverity(
        accountId,
        InventoryAlertType.LOW_AVAILABLE_BALANCE,
        InventoryAlertSeverity.CRITICAL,
      );
      resolved += r;

      const wasCreated = await this.createAlertIfNeeded({
        accountId: account.id,
        accountName: account.name,
        type: InventoryAlertType.LOW_AVAILABLE_BALANCE,
        severity: InventoryAlertSeverity.WARNING,
        title: `Low balance warning: ${account.name}`,
        message: `Account "${account.name}" has low available balance: ${availableStars} Stars (threshold: ${WARNING_THRESHOLD})`,
        threshold: WARNING_THRESHOLD,
        currentValue: availableStars,
      });
      if (wasCreated) created++;
    } else {
      // Balance above warning threshold — resolve all LOW_AVAILABLE_BALANCE alerts
      const r = await this.resolveAlerts(accountId, InventoryAlertType.LOW_AVAILABLE_BALANCE);
      resolved += r;
    }

    return { created, resolved };
  }

  async listAlerts(params: {
    resolved?: boolean;
    severity?: InventoryAlertSeverity;
    type?: InventoryAlertType;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, params.page ?? 1);
    const limit = Math.min(100, Math.max(1, params.limit ?? 20));
    const skip = (page - 1) * limit;

    const where = {
      ...(params.resolved !== undefined && { resolved: params.resolved }),
      ...(params.severity && { severity: params.severity }),
      ...(params.type && { type: params.type }),
    };

    const [items, total] = await Promise.all([
      this.prisma.inventoryAlert.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: { account: { select: { id: true, name: true, availableStars: true, status: true } } },
      }),
      this.prisma.inventoryAlert.count({ where }),
    ]);

    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async getAlertSummary() {
    const [total, unresolved, warning, critical, latest] = await Promise.all([
      this.prisma.inventoryAlert.count(),
      this.prisma.inventoryAlert.count({ where: { resolved: false } }),
      this.prisma.inventoryAlert.count({ where: { resolved: false, severity: InventoryAlertSeverity.WARNING } }),
      this.prisma.inventoryAlert.count({ where: { resolved: false, severity: InventoryAlertSeverity.CRITICAL } }),
      this.prisma.inventoryAlert.findFirst({ where: { resolved: false }, orderBy: { createdAt: 'desc' }, select: { createdAt: true } }),
    ]);

    const affectedAccounts = await this.prisma.inventoryAlert.findMany({
      where: { resolved: false, accountId: { not: null } },
      select: { accountId: true },
      distinct: ['accountId'],
    });

    return {
      total,
      unresolved,
      warning,
      critical,
      affectedAccountCount: affectedAccounts.length,
      latestAlertAt: latest?.createdAt ?? null,
      healthy: unresolved === 0,
    };
  }

  // ── Private helpers ──────────────────────────────────────────────────────────

  private async createAlertIfNeeded(params: {
    accountId: string;
    accountName: string;
    type: InventoryAlertType;
    severity: InventoryAlertSeverity;
    title: string;
    message: string;
    threshold?: number;
    currentValue?: number;
  }): Promise<boolean> {
    const existing = await this.prisma.inventoryAlert.findFirst({
      where: { accountId: params.accountId, type: params.type, severity: params.severity, resolved: false },
    });

    if (existing) return false;

    await this.prisma.inventoryAlert.create({
      data: {
        accountId: params.accountId,
        type: params.type,
        severity: params.severity,
        title: params.title,
        message: params.message,
        threshold: params.threshold,
        currentValue: params.currentValue,
      },
    });

    this.logger.warn(
      `Alert created: type=${params.type} severity=${params.severity} account=${params.accountName} value=${params.currentValue}`,
    );

    this.realtime.publishInventoryAlert({
      alertId: 'new',
      accountId: params.accountId,
      accountName: params.accountName,
      alertType: params.type,
      severity: params.severity,
      title: params.title,
      currentValue: params.currentValue,
      threshold: params.threshold,
    });

    return true;
  }

  private async resolveAlerts(accountId: string, type: InventoryAlertType): Promise<number> {
    const result = await this.prisma.inventoryAlert.updateMany({
      where: { accountId, type, resolved: false },
      data: { resolved: true, resolvedAt: new Date() },
    });

    if (result.count > 0) {
      this.logger.log(`Resolved ${result.count} alert(s): type=${type} accountId=${accountId}`);
    }

    return result.count;
  }

  private async resolveAlertsBySeverity(
    accountId: string,
    type: InventoryAlertType,
    severity: InventoryAlertSeverity,
  ): Promise<number> {
    const result = await this.prisma.inventoryAlert.updateMany({
      where: { accountId, type, severity, resolved: false },
      data: { resolved: true, resolvedAt: new Date() },
    });

    if (result.count > 0) {
      this.logger.log(
        `Resolved ${result.count} ${severity} alert(s): type=${type} accountId=${accountId}`,
      );
    }

    return result.count;
  }
}
