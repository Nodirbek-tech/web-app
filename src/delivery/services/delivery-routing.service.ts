import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { InventoryRoutingService } from '../../inventory/inventory-routing.service';
import { DeliveryProviderRegistryService } from './delivery-provider-registry.service';
import { DeliverySafetyService } from './delivery-safety.service';
import { DeliveryProviderType } from '../enums/delivery-provider-type.enum';
import { DeliveryProviderAccountStatus } from '../enums/delivery-provider-account-status.enum';
import { DeliveryProviderAccountType } from '../enums/delivery-provider-account-type.enum';
import { DeliveryProviderSessionStatus } from '../enums/delivery-provider-session-status.enum';
import { DeliveryRouteTestDto } from '../dto/delivery-route-test.dto';
import {
  DeliveryInventoryAccountInfo,
  DeliveryProviderAccountInfo,
  DeliveryRoutePlan,
  RouteExclusion,
  RouteStatus,
} from '../types/delivery-route-plan.type';

type RawProviderAccount = {
  id: string;
  providerType: string;
  displayName: string;
  status: string;
  sessionStatus: string;
  priority: number;
  supportsStars: boolean;
  supportsPremium: boolean;
  cooldownUntil: Date | null;
  createdAt: Date;
};

@Injectable()
export class DeliveryRoutingService {
  private readonly logger = new Logger(DeliveryRoutingService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly inventoryRouting: InventoryRoutingService,
    private readonly registry: DeliveryProviderRegistryService,
    private readonly safety: DeliverySafetyService,
  ) {}

  async simulateRoute(dto: DeliveryRouteTestDto): Promise<DeliveryRoutePlan> {
    const {
      quantity,
      productType,
      orderId,
      preferredInventoryAccountId,
      preferredProviderAccountId,
    } = dto;
    const warnings: string[] = [];
    const exclusions: RouteExclusion[] = [];

    const isStarsProduct = this.isStars(productType);
    const isPremiumProduct = this.isPremium(productType);

    this.logger.log(
      `[DeliveryRouting] Simulate route: qty=${quantity} type=${productType} orderId=${orderId ?? 'none'}`,
    );

    // ── Step 1: Select inventory account via existing routing service ──────────
    const routingResult = await this.inventoryRouting.selectProviderForOrder({
      quantity,
      productType,
      orderId,
      preferredAccountId: preferredInventoryAccountId,
    });

    if (routingResult.warnings?.length) {
      warnings.push(...routingResult.warnings);
    }

    if (!routingResult.success || !routingResult.accountId) {
      this.logger.warn(
        `[DeliveryRouting] No eligible inventory account: ${routingResult.reason}`,
      );
      return {
        success: false,
        orderId,
        productType,
        quantity,
        routeStatus: 'NO_ROUTE',
        reason: routingResult.reason ?? 'No eligible inventory account found',
        warnings,
        exclusions,
      };
    }

    // ── Step 2: Load inventory account details ────────────────────────────────
    const inventoryAccount = await this.prisma.inventoryAccount.findUnique({
      where: { id: routingResult.accountId },
    });

    if (!inventoryAccount) {
      return {
        success: false,
        orderId,
        productType,
        quantity,
        routeStatus: 'BLOCKED',
        reason: 'Selected inventory account no longer exists',
        warnings,
        exclusions,
      };
    }

    const inventoryAccountInfo: DeliveryInventoryAccountInfo = {
      id: inventoryAccount.id,
      providerName: inventoryAccount.name,
      availableStars: inventoryAccount.availableStars,
      reservedStars: inventoryAccount.reservedStars,
      deliveredStars: inventoryAccount.deliveredStars,
    };

    // ── Step 3: Find provider accounts linked to selected inventory account ───
    const allLinked = await this.prisma.deliveryProviderAccount.findMany({
      where: { inventoryAccountId: routingResult.accountId },
      orderBy: [{ priority: 'asc' }, { createdAt: 'asc' }],
    });

    const eligible: RawProviderAccount[] = [];
    for (const pa of allLinked) {
      const exclusionReason = this.checkProviderAccountEligibility(
        pa as RawProviderAccount,
        isStarsProduct,
        isPremiumProduct,
        warnings,
      );
      if (exclusionReason) {
        exclusions.push({ providerAccountId: pa.id, reason: exclusionReason });
      } else {
        eligible.push(pa as RawProviderAccount);
      }
    }

    // ── Step 3b: Filter by safety layer ──────────────────────────────────────
    const safetyFiltered: RawProviderAccount[] = [];
    for (const pa of eligible) {
      const routable = await this.safety.isProviderRoutable(pa.id);
      if (!routable) {
        const safetyResult = await this.safety.evaluateProviderSafety(pa.id);
        exclusions.push({
          providerAccountId: pa.id,
          reason: safetyResult.exclusionReason ?? `Safety status: ${safetyResult.safetyStatus}`,
        });
      } else {
        safetyFiltered.push(pa);
      }
    }
    const finalEligible = safetyFiltered;

    // Sort by session health desc, priority asc, createdAt asc
    finalEligible.sort((a, b) => {
      const sessionDiff =
        this.sessionHealthScore(b.sessionStatus) - this.sessionHealthScore(a.sessionStatus);
      if (sessionDiff !== 0) return sessionDiff;
      if (a.priority !== b.priority) return a.priority - b.priority;
      return a.createdAt.getTime() - b.createdAt.getTime();
    });

    // Apply preferred provider account hint
    let selected: RawProviderAccount | null = null;
    if (preferredProviderAccountId) {
      selected = finalEligible.find((pa) => pa.id === preferredProviderAccountId) ?? null;
      if (!selected) {
        warnings.push(
          `Preferred provider account ${preferredProviderAccountId} is not eligible; using best available`,
        );
      }
    }
    if (!selected) {
      selected = finalEligible[0] ?? null;
    }

    if (!selected) {
      this.logger.warn(
        `[DeliveryRouting] No eligible provider account for inventoryAccount=${routingResult.accountId}`,
      );
      return {
        success: false,
        orderId,
        productType,
        quantity,
        inventoryAccount: inventoryAccountInfo,
        routeStatus: 'NO_ROUTE',
        reason: 'No eligible delivery provider account linked to selected inventory account',
        warnings,
        exclusions,
      };
    }

    const providerAccountInfo: DeliveryProviderAccountInfo = {
      id: selected.id,
      providerType: selected.providerType as 'MOCK' | 'TELEGRAM_REAL',
      displayName: selected.displayName,
      status: selected.status,
      sessionStatus: selected.sessionStatus,
      priority: selected.priority,
    };

    // ── Step 4: Resolve provider from registry ────────────────────────────────
    const providerType = selected.providerType as DeliveryProviderType;
    const provider = this.registry.getProvider(providerType);

    if (!provider) {
      this.logger.warn(`[DeliveryRouting] Provider not registered: ${providerType}`);
      return {
        success: false,
        orderId,
        productType,
        quantity,
        inventoryAccount: inventoryAccountInfo,
        providerAccount: providerAccountInfo,
        routeStatus: 'BLOCKED',
        reason: 'PROVIDER_NOT_REGISTERED',
        warnings,
        exclusions,
      };
    }

    // ── Step 5: Check provider health ─────────────────────────────────────────
    const health = await provider.getHealthStatus().catch(() => ({
      status: 'UNKNOWN' as const,
      checkedAt: new Date(),
    }));
    const capabilities = provider.getCapabilities();
    const healthStr = health.status as string;

    // Return early for BLOCKED health states
    if (healthStr === 'DISABLED' || healthStr === 'CRITICAL') {
      this.logger.warn(
        `[DeliveryRouting] Provider ${providerType} health=${healthStr} — blocked`,
      );
      return {
        success: false,
        orderId,
        productType,
        quantity,
        inventoryAccount: inventoryAccountInfo,
        providerAccount: providerAccountInfo,
        deliveryProvider: {
          type: providerType as 'MOCK' | 'TELEGRAM_REAL',
          health: healthStr,
          capabilities,
        },
        routeStatus: 'BLOCKED',
        reason: `Provider health is ${healthStr}`,
        warnings,
        exclusions,
      };
    }

    // ── Step 6: Capability check ──────────────────────────────────────────────
    if (isStarsProduct && !provider.supportsStarsDelivery()) {
      return {
        success: false,
        orderId,
        productType,
        quantity,
        inventoryAccount: inventoryAccountInfo,
        providerAccount: providerAccountInfo,
        deliveryProvider: {
          type: providerType as 'MOCK' | 'TELEGRAM_REAL',
          health: healthStr,
          capabilities,
        },
        routeStatus: 'BLOCKED',
        reason: 'Provider does not support Stars delivery',
        warnings,
        exclusions,
      };
    }

    if (isPremiumProduct && !provider.supportsPremiumDelivery()) {
      return {
        success: false,
        orderId,
        productType,
        quantity,
        inventoryAccount: inventoryAccountInfo,
        providerAccount: providerAccountInfo,
        deliveryProvider: {
          type: providerType as 'MOCK' | 'TELEGRAM_REAL',
          health: healthStr,
          capabilities,
        },
        routeStatus: 'BLOCKED',
        reason: 'Provider does not support Premium delivery',
        warnings,
        exclusions,
      };
    }

    // ── Step 7: Determine final route status (health is not DISABLED/CRITICAL here) ─
    let routeStatus: RouteStatus;
    let reason: string;

    if (healthStr === 'WARNING' || healthStr === 'UNKNOWN') {
      routeStatus = 'WARNING';
      reason = `Provider health is ${healthStr}`;
    } else if (providerType === DeliveryProviderType.TELEGRAM_REAL) {
      // TELEGRAM_REAL is never production-READY while real delivery is not implemented
      routeStatus = 'WARNING';
      reason =
        'TELEGRAM_REAL provider is registered but real delivery execution is not yet implemented (dry-run only)';
      warnings.push(
        'Real Telegram delivery is not implemented in this phase. This routing plan is for pre-configuration only.',
      );
    } else {
      routeStatus = 'READY';
      reason = 'Route is ready for delivery';
    }

    // Downgrade READY to WARNING for problematic session states that passed eligibility
    if (
      routeStatus === 'READY' &&
      (selected.sessionStatus === (DeliveryProviderSessionStatus.NOT_CONFIGURED as string) ||
        selected.sessionStatus === (DeliveryProviderSessionStatus.DISCONNECTED as string))
    ) {
      routeStatus = 'WARNING';
      reason = `Provider account session is ${selected.sessionStatus}`;
    }

    this.logger.log(
      `[DeliveryRouting] Route result: status=${routeStatus} provider=${providerType} account=${selected.id} orderId=${orderId ?? 'none'}`,
    );

    return {
      success: routeStatus === 'READY' || routeStatus === 'WARNING',
      orderId,
      productType,
      quantity,
      inventoryAccount: inventoryAccountInfo,
      providerAccount: providerAccountInfo,
      deliveryProvider: {
        type: providerType as 'MOCK' | 'TELEGRAM_REAL',
        health: healthStr,
        capabilities,
      },
      routeStatus,
      reason,
      warnings,
      exclusions,
    };
  }

  async getRoutingSummary() {
    const [totalInventoryAccounts, allProviderAccounts] = await Promise.all([
      this.prisma.inventoryAccount.count(),
      this.prisma.deliveryProviderAccount.findMany({
        select: {
          id: true,
          providerType: true,
          status: true,
          sessionStatus: true,
          cooldownUntil: true,
          inventoryAccountId: true,
        },
      }),
    ]);

    const active = allProviderAccounts.filter(
      (pa) => (pa.status as string) === (DeliveryProviderAccountStatus.ACTIVE as string),
    );
    const blocked = allProviderAccounts.filter(
      (pa) => (pa.status as string) !== (DeliveryProviderAccountStatus.ACTIVE as string),
    );
    const mock = allProviderAccounts.filter(
      (pa) => (pa.providerType as string) === (DeliveryProviderAccountType.MOCK as string),
    );
    const telegramReal = allProviderAccounts.filter(
      (pa) =>
        (pa.providerType as string) === (DeliveryProviderAccountType.TELEGRAM_REAL as string),
    );

    const routable = active.filter((pa) => {
      if (
        (pa.sessionStatus as string) === (DeliveryProviderSessionStatus.ERROR as string) ||
        (pa.sessionStatus as string) === (DeliveryProviderSessionStatus.EXPIRED as string)
      ) {
        return false;
      }
      if (pa.cooldownUntil && pa.cooldownUntil > new Date()) return false;
      return true;
    });

    const warnings: string[] = [];
    if (active.length === 0) {
      warnings.push('No active provider accounts configured');
    }
    if (routable.length === 0) {
      warnings.push('No routable provider accounts available');
    }
    const unlinked = active.filter((pa) => !pa.inventoryAccountId);
    if (unlinked.length > 0) {
      warnings.push(
        `${unlinked.length} active provider account(s) are not linked to an inventory account`,
      );
    }

    return {
      totalInventoryAccounts,
      totalProviderAccounts: allProviderAccounts.length,
      activeProviderAccounts: active.length,
      blockedProviderAccounts: blocked.length,
      mockProviderAccounts: mock.length,
      telegramRealProviderAccounts: telegramReal.length,
      routableAccountsCount: routable.length,
      warnings,
    };
  }

  async getProvidersJoinedView() {
    const providerAccounts = await this.prisma.deliveryProviderAccount.findMany({
      include: { inventoryAccount: true },
      orderBy: [{ priority: 'asc' }, { createdAt: 'asc' }],
    });

    return Promise.all(
      providerAccounts.map(async (pa) => {
        const providerType = pa.providerType as unknown as DeliveryProviderType;
        const provider = this.registry.getProvider(providerType);

        let providerHealth = 'NOT_REGISTERED';
        let providerCapabilities: object | null = null;

        if (provider) {
          const health = await provider.getHealthStatus().catch(() => ({
            status: 'UNKNOWN',
            checkedAt: new Date(),
          }));
          providerHealth = health.status;
          providerCapabilities = provider.getCapabilities();
        }

        return {
          providerAccount: {
            id: pa.id,
            providerType: pa.providerType,
            displayName: pa.displayName,
            status: pa.status,
            sessionStatus: pa.sessionStatus,
            priority: pa.priority,
            supportsStars: pa.supportsStars,
            supportsPremium: pa.supportsPremium,
            cooldownUntil: pa.cooldownUntil,
          },
          inventoryAccount: pa.inventoryAccount
            ? {
                id: pa.inventoryAccount.id,
                name: pa.inventoryAccount.name,
                status: pa.inventoryAccount.status,
                availableStars: pa.inventoryAccount.availableStars,
                reservedStars: pa.inventoryAccount.reservedStars,
              }
            : null,
          deliveryProvider: {
            type: providerType,
            health: providerHealth,
            capabilities: providerCapabilities,
            registered: !!provider,
          },
        };
      }),
    );
  }

  // ─── Private helpers ──────────────────────────────────────────────────────

  private checkProviderAccountEligibility(
    pa: RawProviderAccount,
    isStarsProduct: boolean,
    isPremiumProduct: boolean,
    warnings: string[],
  ): string | null {
    if ((pa.status as string) !== (DeliveryProviderAccountStatus.ACTIVE as string)) {
      return `Account status is ${pa.status}`;
    }

    if (isStarsProduct && !pa.supportsStars) {
      return 'Does not support Stars delivery';
    }

    if (isPremiumProduct && !pa.supportsPremium) {
      return 'Does not support Premium delivery';
    }

    if (
      (pa.sessionStatus as string) === (DeliveryProviderSessionStatus.ERROR as string) ||
      (pa.sessionStatus as string) === (DeliveryProviderSessionStatus.EXPIRED as string)
    ) {
      return `Session status is ${pa.sessionStatus}`;
    }

    if (pa.cooldownUntil && pa.cooldownUntil > new Date()) {
      return `Account is in cooldown until ${pa.cooldownUntil.toISOString()}`;
    }

    // These pass eligibility but produce warnings and may downgrade route status
    if ((pa.sessionStatus as string) === (DeliveryProviderSessionStatus.NOT_CONFIGURED as string)) {
      warnings.push(`Provider account "${pa.displayName}" session is NOT_CONFIGURED`);
    } else if (
      (pa.sessionStatus as string) === (DeliveryProviderSessionStatus.DISCONNECTED as string)
    ) {
      warnings.push(`Provider account "${pa.displayName}" session is DISCONNECTED`);
    }

    return null;
  }

  private sessionHealthScore(sessionStatus: string): number {
    switch (sessionStatus) {
      case DeliveryProviderSessionStatus.CONNECTED:
        return 3;
      case DeliveryProviderSessionStatus.CONFIGURED:
        return 2;
      case DeliveryProviderSessionStatus.NOT_CONFIGURED:
        return 1;
      case DeliveryProviderSessionStatus.DISCONNECTED:
        return 0;
      default:
        return 0;
    }
  }

  private isStars(productType: string): boolean {
    return productType.toUpperCase().includes('STARS');
  }

  private isPremium(productType: string): boolean {
    return productType.toUpperCase().includes('PREMIUM');
  }
}
