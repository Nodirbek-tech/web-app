import { Injectable, Logger } from '@nestjs/common';
import { InventoryAccountStatus, InventoryAlertSeverity } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';

export interface RoutingInput {
  quantity: number;
  productType?: string;
  orderId?: string;
  preferredAccountId?: string;
}

export interface RoutingResult {
  success: boolean;
  accountId?: string;
  reason?: string;
  warnings?: string[];
}

export type ProviderHealthStatus = 'HEALTHY' | 'WARNING' | 'CRITICAL' | 'DISABLED';

export interface AccountEligibility {
  accountId: string;
  accountName: string;
  eligible: boolean;
  exclusionReason?: string;
  warnings: string[];
  healthStatus: ProviderHealthStatus;
  routingScore: number;
  availableStars: number;
  priority: number;
  preferredForFulfillment: boolean;
}

type AccountWithAlerts = {
  id: string;
  name: string;
  status: InventoryAccountStatus;
  availableStars: number;
  priority: number;
  preferredForFulfillment: boolean;
  alerts: Array<{ severity: string; type: string }>;
};

@Injectable()
export class InventoryRoutingService {
  private readonly logger = new Logger(InventoryRoutingService.name);

  constructor(private readonly prisma: PrismaService) {}

  async selectProviderForOrder(input: RoutingInput): Promise<RoutingResult> {
    const { quantity, orderId, preferredAccountId } = input;

    this.logger.log(
      `[Routing] Selecting provider: quantity=${quantity} orderId=${orderId ?? 'test'} preferred=${preferredAccountId ?? 'none'}`,
    );

    const eligibilityList = await this.getEligibleAccounts(quantity);
    const eligible = eligibilityList.filter((e) => e.eligible);
    const warnings: string[] = [];

    for (const e of eligible) {
      warnings.push(...e.warnings);
    }

    if (eligible.length === 0) {
      this.logger.warn(
        `[Routing] No eligible providers for quantity=${quantity} orderId=${orderId ?? 'test'}`,
      );
      return {
        success: false,
        reason: 'No eligible provider accounts available',
        warnings,
      };
    }

    // Try explicitly preferred account first
    if (preferredAccountId) {
      const preferred = eligible.find((e) => e.accountId === preferredAccountId);
      if (preferred) {
        this.logger.log(
          `[Routing] Selected preferred account=${preferredAccountId} orderId=${orderId ?? 'test'}`,
        );
        return {
          success: true,
          accountId: preferred.accountId,
          reason: 'Explicitly preferred account selected',
          warnings,
        };
      }
      this.logger.warn(
        `[Routing] Preferred account=${preferredAccountId} not eligible — falling through`,
      );
      warnings.push(
        `Preferred account ${preferredAccountId} is not eligible; using best available`,
      );
    }

    // Sort by routing score descending (higher = better)
    const sorted = [...eligible].sort((a, b) => b.routingScore - a.routingScore);
    const selected = sorted[0];

    this.logger.log(
      `[Routing] Selected account=${selected.accountId} score=${selected.routingScore} preferred=${selected.preferredForFulfillment} orderId=${orderId ?? 'test'}`,
    );

    return {
      success: true,
      accountId: selected.accountId,
      reason: selected.preferredForFulfillment
        ? 'Preferred-for-fulfillment account selected'
        : `Best available account (priority=${selected.priority} stars=${selected.availableStars})`,
      warnings,
    };
  }

  async getEligibleAccounts(quantity: number): Promise<AccountEligibility[]> {
    const accounts = await this.prisma.inventoryAccount.findMany({
      include: {
        alerts: {
          where: { resolved: false },
          select: { severity: true, type: true },
        },
      },
      orderBy: { priority: 'asc' },
    });

    return accounts.map((account) => this.evaluateEligibility(account, quantity));
  }

  calculateRoutingScore(
    priority: number,
    preferredForFulfillment: boolean,
    availableStars: number,
  ): number {
    // Higher score = better candidate.
    // preferredForFulfillment flag carries the highest weight.
    // Lower numeric priority value = higher precedence → invert relative to 1000.
    // availableStars acts as a tiebreaker.
    const preferredBonus = preferredForFulfillment ? 100_000 : 0;
    const priorityScore = Math.max(0, 1000 - priority);
    const starsScore = Math.floor(availableStars / 100);
    return preferredBonus + priorityScore + starsScore;
  }

  validateProviderEligibility(account: AccountWithAlerts, quantity: number): AccountEligibility {
    return this.evaluateEligibility(account, quantity);
  }

  async getProviderDiagnostics() {
    const accounts = await this.prisma.inventoryAccount.findMany({
      include: {
        alerts: {
          where: { resolved: false },
          select: { id: true, severity: true, type: true, title: true, createdAt: true },
        },
        _count: { select: { ledgerEntries: true } },
      },
      orderBy: { priority: 'asc' },
    });

    return accounts.map((account) => {
      const eligibility = this.evaluateEligibility(account, 1);
      return {
        id: account.id,
        name: account.name,
        providerType: account.providerType,
        status: account.status,
        priority: account.priority,
        preferredForFulfillment: account.preferredForFulfillment,
        availableStars: account.availableStars,
        reservedStars: account.reservedStars,
        deliveredStars: account.deliveredStars,
        lowBalanceThreshold: account.lowBalanceThreshold,
        healthStatus: eligibility.healthStatus,
        activeAlerts: account.alerts,
        routingScore: this.calculateRoutingScore(
          account.priority,
          account.preferredForFulfillment,
          account.availableStars,
        ),
        ledgerEntryCount: account._count.ledgerEntries,
        createdAt: account.createdAt,
        updatedAt: account.updatedAt,
      };
    });
  }

  async getProviderDiagnosticsById(accountId: string) {
    const account = await this.prisma.inventoryAccount.findUnique({
      where: { id: accountId },
      include: {
        alerts: {
          where: { resolved: false },
          select: {
            id: true,
            severity: true,
            type: true,
            title: true,
            message: true,
            createdAt: true,
          },
        },
        _count: { select: { ledgerEntries: true } },
      },
    });

    if (!account) return null;

    const eligibility = this.evaluateEligibility(account, 1);

    return {
      id: account.id,
      name: account.name,
      providerType: account.providerType,
      status: account.status,
      priority: account.priority,
      preferredForFulfillment: account.preferredForFulfillment,
      availableStars: account.availableStars,
      reservedStars: account.reservedStars,
      deliveredStars: account.deliveredStars,
      lowBalanceThreshold: account.lowBalanceThreshold,
      metadata: account.metadata,
      healthStatus: eligibility.healthStatus,
      warnings: eligibility.warnings,
      activeAlerts: account.alerts,
      routingScore: this.calculateRoutingScore(
        account.priority,
        account.preferredForFulfillment,
        account.availableStars,
      ),
      ledgerEntryCount: account._count.ledgerEntries,
      createdAt: account.createdAt,
      updatedAt: account.updatedAt,
    };
  }

  // ── Private ──────────────────────────────────────────────────────────────────

  private evaluateEligibility(account: AccountWithAlerts, quantity: number): AccountEligibility {
    const warnings: string[] = [];
    let eligible = true;
    let exclusionReason: string | undefined;

    const hasCritical = account.alerts.some(
      (a) => a.severity === InventoryAlertSeverity.CRITICAL,
    );
    const hasWarning = account.alerts.some(
      (a) => a.severity === InventoryAlertSeverity.WARNING,
    );

    if (account.status !== InventoryAccountStatus.ACTIVE) {
      eligible = false;
      exclusionReason = `Account is ${account.status}`;
    }

    if (eligible && account.availableStars < quantity) {
      eligible = false;
      exclusionReason = `Insufficient balance (available=${account.availableStars} required=${quantity})`;
    }

    // Unresolved CRITICAL alert disqualifies the account
    if (eligible && hasCritical) {
      eligible = false;
      exclusionReason = 'Unresolved CRITICAL alert';
    }

    // Unresolved WARNING alert: eligible but flagged
    if (eligible && hasWarning) {
      warnings.push(`Account "${account.name}" has an unresolved WARNING alert`);
    }

    let healthStatus: ProviderHealthStatus;
    if (account.status !== InventoryAccountStatus.ACTIVE) {
      healthStatus = 'DISABLED';
    } else if (hasCritical) {
      healthStatus = 'CRITICAL';
    } else if (hasWarning) {
      healthStatus = 'WARNING';
    } else {
      healthStatus = 'HEALTHY';
    }

    return {
      accountId: account.id,
      accountName: account.name,
      eligible,
      exclusionReason,
      warnings,
      healthStatus,
      routingScore: this.calculateRoutingScore(
        account.priority,
        account.preferredForFulfillment,
        account.availableStars,
      ),
      availableStars: account.availableStars,
      priority: account.priority,
      preferredForFulfillment: account.preferredForFulfillment,
    };
  }
}
