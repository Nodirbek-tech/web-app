import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { ProviderSafetyResult } from '../types/provider-safety-result.type';

const MAX_REQUESTS_PER_MINUTE = 30;
const MAX_REQUESTS_PER_HOUR = 500;
const MAX_CONSECUTIVE_FAILURES = 5;
const DEFAULT_COOLDOWN_MINUTES = 15;

@Injectable()
export class DeliverySafetyService {
  private readonly logger = new Logger(DeliverySafetyService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getOrCreateSafetyState(providerAccountId: string) {
    const existing = await this.prisma.deliveryProviderSafetyState.findUnique({
      where: { providerAccountId },
    });
    if (existing) return existing;

    const account = await this.prisma.deliveryProviderAccount.findUnique({
      where: { id: providerAccountId },
    });
    if (!account) {
      throw new NotFoundException(`Provider account ${providerAccountId} not found`);
    }

    return this.prisma.deliveryProviderSafetyState.create({
      data: { providerAccountId },
    });
  }

  async registerDeliveryAttempt(providerAccountId: string): Promise<void> {
    const state = await this.getOrCreateSafetyState(providerAccountId);
    const now = new Date();

    const minuteAgo = new Date(now.getTime() - 60_000);
    const hourAgo = new Date(now.getTime() - 3_600_000);

    const lastReq = state.lastRequestAt;

    // Reset per-minute counter if window has passed
    const minuteCount =
      lastReq && lastReq > minuteAgo ? state.requestsLastMinute + 1 : 1;
    const hourCount =
      lastReq && lastReq > hourAgo ? state.requestsLastHour + 1 : 1;

    const updated = await this.prisma.deliveryProviderSafetyState.update({
      where: { providerAccountId },
      data: {
        requestsLastMinute: minuteCount,
        requestsLastHour: hourCount,
        lastRequestAt: now,
      },
    });

    if (minuteCount > MAX_REQUESTS_PER_MINUTE) {
      this.logger.warn(
        `[DeliverySafety] Rate limit exceeded (per-minute) for account ${providerAccountId}: ${minuteCount} req/min`,
      );
      if (updated.safetyStatus === 'HEALTHY') {
        await this.prisma.deliveryProviderSafetyState.update({
          where: { providerAccountId },
          data: { safetyStatus: 'WARNING' },
        });
      }
    }

    if (hourCount > MAX_REQUESTS_PER_HOUR) {
      this.logger.warn(
        `[DeliverySafety] Rate limit exceeded (per-hour) for account ${providerAccountId}: ${hourCount} req/hour`,
      );
      await this.triggerCooldown(
        providerAccountId,
        DEFAULT_COOLDOWN_MINUTES,
        'Per-hour rate limit exceeded',
      );
    }
  }

  async registerDeliverySuccess(providerAccountId: string): Promise<void> {
    const state = await this.getOrCreateSafetyState(providerAccountId);
    const now = new Date();

    const wasCircuitOpen = state.safetyStatus === 'CIRCUIT_OPEN';
    const wasCooldown = state.safetyStatus === 'COOLDOWN';

    await this.prisma.deliveryProviderSafetyState.update({
      where: { providerAccountId },
      data: {
        successCount: { increment: 1 },
        consecutiveFailures: 0,
        lastSuccessAt: now,
        safetyStatus: wasCircuitOpen || wasCooldown ? state.safetyStatus : 'HEALTHY',
      },
    });
  }

  async registerDeliveryFailure(providerAccountId: string, reason?: string): Promise<void> {
    const state = await this.getOrCreateSafetyState(providerAccountId);
    const now = new Date();

    const newConsecutive = state.consecutiveFailures + 1;

    await this.prisma.deliveryProviderSafetyState.update({
      where: { providerAccountId },
      data: {
        failureCount: { increment: 1 },
        consecutiveFailures: newConsecutive,
        lastFailureAt: now,
      },
    });

    if (newConsecutive >= MAX_CONSECUTIVE_FAILURES) {
      this.logger.warn(
        `[DeliverySafety] Circuit breaker threshold reached for account ${providerAccountId}: ${newConsecutive} consecutive failures`,
      );
      await this.openCircuitBreaker(
        providerAccountId,
        reason ?? `${newConsecutive} consecutive failures`,
      );
    } else if (newConsecutive >= 2) {
      await this.prisma.deliveryProviderSafetyState.update({
        where: { providerAccountId },
        data: { safetyStatus: 'WARNING' },
      });
    }
  }

  async triggerCooldown(
    providerAccountId: string,
    minutes: number = DEFAULT_COOLDOWN_MINUTES,
    reason?: string,
  ): Promise<void> {
    const cooldownUntil = new Date(Date.now() + minutes * 60_000);

    await this.prisma.deliveryProviderSafetyState.update({
      where: { providerAccountId },
      data: {
        safetyStatus: 'COOLDOWN',
        cooldownUntil,
      },
    });

    this.logger.warn(
      `[DeliverySafety] Cooldown triggered for account ${providerAccountId} until ${cooldownUntil.toISOString()} — reason: ${reason ?? 'manual'}`,
    );
  }

  async clearCooldown(providerAccountId: string): Promise<void> {
    await this.prisma.deliveryProviderSafetyState.update({
      where: { providerAccountId },
      data: {
        cooldownUntil: null,
        safetyStatus: 'HEALTHY',
      },
    });

    this.logger.log(`[DeliverySafety] Cooldown cleared for account ${providerAccountId}`);
  }

  async openCircuitBreaker(providerAccountId: string, reason: string): Promise<void> {
    await this.prisma.deliveryProviderSafetyState.update({
      where: { providerAccountId },
      data: {
        safetyStatus: 'CIRCUIT_OPEN',
        circuitOpenedAt: new Date(),
        circuitReason: reason,
      },
    });

    this.logger.warn(
      `[DeliverySafety] Circuit breaker opened for account ${providerAccountId} — reason: ${reason}`,
    );
  }

  async closeCircuitBreaker(providerAccountId: string): Promise<void> {
    await this.prisma.deliveryProviderSafetyState.update({
      where: { providerAccountId },
      data: {
        safetyStatus: 'HEALTHY',
        circuitOpenedAt: null,
        circuitReason: null,
        consecutiveFailures: 0,
      },
    });

    this.logger.log(`[DeliverySafety] Circuit breaker closed for account ${providerAccountId}`);
  }

  async evaluateProviderSafety(providerAccountId: string): Promise<ProviderSafetyResult> {
    const state = await this.getOrCreateSafetyState(providerAccountId);
    const now = new Date();

    const cooldownActive = !!(state.cooldownUntil && state.cooldownUntil > now);

    // Auto-resolve expired cooldown (read-only evaluation — we update status if expired)
    let effectiveStatus = state.safetyStatus as string;
    if (effectiveStatus === 'COOLDOWN' && !cooldownActive) {
      await this.prisma.deliveryProviderSafetyState.update({
        where: { providerAccountId },
        data: { safetyStatus: 'HEALTHY' },
      });
      effectiveStatus = 'HEALTHY';
    }

    const routable = this.isStatusRoutable(effectiveStatus, cooldownActive);
    const exclusionReason = routable ? undefined : this.buildExclusionReason(effectiveStatus, state);

    return {
      providerAccountId,
      safetyStatus: effectiveStatus,
      routable,
      exclusionReason,
      failureCount: state.failureCount,
      consecutiveFailures: state.consecutiveFailures,
      successCount: state.successCount,
      lastFailureAt: state.lastFailureAt,
      lastSuccessAt: state.lastSuccessAt,
      cooldownUntil: state.cooldownUntil,
      cooldownActive,
      circuitOpenedAt: state.circuitOpenedAt,
      circuitReason: state.circuitReason,
      requestsLastMinute: state.requestsLastMinute,
      requestsLastHour: state.requestsLastHour,
      lastRequestAt: state.lastRequestAt,
    };
  }

  async isProviderRoutable(providerAccountId: string): Promise<boolean> {
    const safetyState = await this.prisma.deliveryProviderSafetyState.findUnique({
      where: { providerAccountId },
    });

    // No safety state = HEALTHY by default (MOCK compatibility)
    if (!safetyState) return true;

    const now = new Date();
    const status = safetyState.safetyStatus as string;
    const cooldownActive = !!(safetyState.cooldownUntil && safetyState.cooldownUntil > now);

    return this.isStatusRoutable(status, cooldownActive);
  }

  async getSafetyDiagnostics() {
    const now = new Date();
    const staleThreshold = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const [allStates, allAccounts] = await Promise.all([
      this.prisma.deliveryProviderSafetyState.findMany({
        include: { providerAccount: { select: { displayName: true, providerType: true } } },
      }),
      this.prisma.deliveryProviderAccount.findMany({ select: { id: true, displayName: true } }),
    ]);

    const stateAccountIds = new Set(allStates.map((s) => s.providerAccountId));
    const missingStates = allAccounts.filter((a) => !stateAccountIds.has(a.id));

    const expiredCooldowns = allStates.filter(
      (s) =>
        (s.safetyStatus as string) === 'COOLDOWN' &&
        s.cooldownUntil &&
        s.cooldownUntil <= now,
    );

    const circuitOpenProviders = allStates.filter(
      (s) => (s.safetyStatus as string) === 'CIRCUIT_OPEN',
    );

    const staleStates = allStates.filter(
      (s) => s.updatedAt < staleThreshold,
    );

    return {
      totalSafetyStates: allStates.length,
      missingStates: missingStates.map((a) => ({ id: a.id, displayName: a.displayName })),
      expiredCooldowns: expiredCooldowns.map((s) => ({
        providerAccountId: s.providerAccountId,
        displayName: s.providerAccount.displayName,
        cooldownUntil: s.cooldownUntil,
      })),
      circuitOpenProviders: circuitOpenProviders.map((s) => ({
        providerAccountId: s.providerAccountId,
        displayName: s.providerAccount.displayName,
        circuitOpenedAt: s.circuitOpenedAt,
        circuitReason: s.circuitReason,
        consecutiveFailures: s.consecutiveFailures,
      })),
      staleStates: staleStates.map((s) => ({
        providerAccountId: s.providerAccountId,
        displayName: s.providerAccount.displayName,
        updatedAt: s.updatedAt,
      })),
    };
  }

  async getSafetySummary() {
    const states = await this.prisma.deliveryProviderSafetyState.findMany({
      include: { providerAccount: { select: { displayName: true, providerType: true } } },
      orderBy: { failureCount: 'desc' },
    });

    const byStatus: Record<string, number> = {
      HEALTHY: 0,
      WARNING: 0,
      COOLDOWN: 0,
      CIRCUIT_OPEN: 0,
      BLOCKED: 0,
    };
    for (const s of states) {
      const key = s.safetyStatus as string;
      byStatus[key] = (byStatus[key] ?? 0) + 1;
    }

    const highestFailureCounts = states
      .filter((s) => s.failureCount > 0)
      .slice(0, 5)
      .map((s) => ({
        providerAccountId: s.providerAccountId,
        displayName: s.providerAccount.displayName,
        failureCount: s.failureCount,
        consecutiveFailures: s.consecutiveFailures,
        safetyStatus: s.safetyStatus,
      }));

    const highestRequestRates = [...states]
      .sort((a, b) => b.requestsLastMinute - a.requestsLastMinute)
      .filter((s) => s.requestsLastMinute > 0)
      .slice(0, 5)
      .map((s) => ({
        providerAccountId: s.providerAccountId,
        displayName: s.providerAccount.displayName,
        requestsLastMinute: s.requestsLastMinute,
        requestsLastHour: s.requestsLastHour,
      }));

    return {
      totalTracked: states.length,
      ...byStatus,
      highestFailureCounts,
      highestRequestRates,
    };
  }

  async resetProviderSafety(providerAccountId: string): Promise<void> {
    await this.getOrCreateSafetyState(providerAccountId);

    await this.prisma.deliveryProviderSafetyState.update({
      where: { providerAccountId },
      data: {
        safetyStatus: 'HEALTHY',
        failureCount: 0,
        consecutiveFailures: 0,
        successCount: 0,
        lastFailureAt: null,
        lastSuccessAt: null,
        cooldownUntil: null,
        circuitOpenedAt: null,
        circuitReason: null,
        requestsLastMinute: 0,
        requestsLastHour: 0,
        lastRequestAt: null,
      },
    });

    this.logger.log(`[DeliverySafety] Safety state reset for account ${providerAccountId}`);
  }

  async listAllSafetyStates() {
    return this.prisma.deliveryProviderSafetyState.findMany({
      include: { providerAccount: { select: { displayName: true, providerType: true, status: true } } },
      orderBy: { updatedAt: 'desc' },
    });
  }

  private isStatusRoutable(status: string, cooldownActive: boolean): boolean {
    if (cooldownActive) return false;
    return status !== 'CIRCUIT_OPEN' && status !== 'BLOCKED' && status !== 'COOLDOWN';
  }

  private buildExclusionReason(
    status: string,
    state: { cooldownUntil: Date | null; circuitReason: string | null; consecutiveFailures: number },
  ): string {
    if (status === 'CIRCUIT_OPEN') {
      return `Circuit breaker open: ${state.circuitReason ?? 'unknown reason'} (${state.consecutiveFailures} consecutive failures)`;
    }
    if (status === 'COOLDOWN') {
      return `Provider in cooldown until ${state.cooldownUntil?.toISOString() ?? 'unknown'}`;
    }
    if (status === 'BLOCKED') {
      return 'Provider is blocked';
    }
    return `Provider safety status: ${status}`;
  }
}
