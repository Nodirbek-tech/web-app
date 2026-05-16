import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { DeliveryProviderAccountStatus } from '../enums/delivery-provider-account-status.enum';
import { DeliveryProviderAccountType } from '../enums/delivery-provider-account-type.enum';
import { DeliveryProviderSessionStatus } from '../enums/delivery-provider-session-status.enum';
import { CreateProviderAccountDto } from '../dto/create-provider-account.dto';
import { UpdateProviderAccountDto } from '../dto/update-provider-account.dto';
import { ProviderAccountQueryDto } from '../dto/provider-account-query.dto';

export type AccountHealth = 'HEALTHY' | 'WARNING' | 'CRITICAL' | 'DISABLED' | 'UNKNOWN';

@Injectable()
export class ProviderAccountService {
  private readonly logger = new Logger(ProviderAccountService.name);

  constructor(private readonly prisma: PrismaService) {}

  async createAccount(dto: CreateProviderAccountDto) {
    if (dto.inventoryAccountId) {
      await this.assertInventoryAccountExists(dto.inventoryAccountId);
    }

    const account = await this.prisma.deliveryProviderAccount.create({
      data: {
        providerType: dto.providerType as any,
        displayName: dto.displayName,
        inventoryAccountId: dto.inventoryAccountId ?? null,
        priority: dto.priority ?? 100,
        supportsStars: dto.supportsStars ?? true,
        supportsPremium: dto.supportsPremium ?? false,
      },
      include: { inventoryAccount: true },
    });

    this.logger.log(
      `Provider account created: id=${account.id} type=${account.providerType} name="${account.displayName}"`,
    );

    return account;
  }

  async updateAccount(id: string, dto: UpdateProviderAccountDto) {
    await this.assertAccountExists(id);

    if (dto.inventoryAccountId !== undefined && dto.inventoryAccountId !== null) {
      await this.assertInventoryAccountExists(dto.inventoryAccountId);
    }

    const account = await this.prisma.deliveryProviderAccount.update({
      where: { id },
      data: {
        ...(dto.displayName !== undefined && { displayName: dto.displayName }),
        ...(dto.inventoryAccountId !== undefined && {
          inventoryAccountId: dto.inventoryAccountId,
        }),
        ...(dto.priority !== undefined && { priority: dto.priority }),
        ...(dto.supportsStars !== undefined && { supportsStars: dto.supportsStars }),
        ...(dto.supportsPremium !== undefined && { supportsPremium: dto.supportsPremium }),
        ...(dto.metadata !== undefined && { metadata: dto.metadata as any }),
      },
      include: { inventoryAccount: true },
    });

    this.logger.log(`Provider account updated: id=${account.id}`);

    return account;
  }

  async listAccounts(query: ProviderAccountQueryDto) {
    const { page = 1, limit = 20, providerType, status, sessionStatus } = query;

    const where: any = {
      ...(providerType && { providerType: providerType as any }),
      ...(status && { status: status as any }),
      ...(sessionStatus && { sessionStatus: sessionStatus as any }),
    };

    const [items, total] = await Promise.all([
      this.prisma.deliveryProviderAccount.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [{ priority: 'asc' }, { createdAt: 'desc' }],
        include: { inventoryAccount: true },
      }),
      this.prisma.deliveryProviderAccount.count({ where }),
    ]);

    return {
      items: items.map((a) => ({ ...a, health: this.deriveAccountHealth(a) })),
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
    };
  }

  async getAccountById(id: string) {
    const account = await this.prisma.deliveryProviderAccount.findUnique({
      where: { id },
      include: { inventoryAccount: true },
    });

    if (!account) {
      throw new NotFoundException(`Delivery provider account not found: ${id}`);
    }

    return { ...account, health: this.deriveAccountHealth(account) };
  }

  async setStatus(id: string, status: DeliveryProviderAccountStatus, reason?: string) {
    await this.assertAccountExists(id);

    const account = await this.prisma.deliveryProviderAccount.update({
      where: { id },
      data: {
        status: status as any,
        ...(reason && { lastErrorMessage: reason }),
      },
      include: { inventoryAccount: true },
    });

    this.logger.log(
      `Provider account status changed: id=${id} status=${status}${reason ? ` reason="${reason}"` : ''}`,
    );

    return { ...account, health: this.deriveAccountHealth(account) };
  }

  async linkInventoryAccount(accountId: string, inventoryAccountId: string) {
    await this.assertAccountExists(accountId);
    await this.assertInventoryAccountExists(inventoryAccountId);

    const account = await this.prisma.deliveryProviderAccount.update({
      where: { id: accountId },
      data: { inventoryAccountId },
      include: { inventoryAccount: true },
    });

    this.logger.log(
      `Inventory account linked: providerAccountId=${accountId} inventoryAccountId=${inventoryAccountId}`,
    );

    return account;
  }

  async unlinkInventoryAccount(accountId: string) {
    await this.assertAccountExists(accountId);

    const account = await this.prisma.deliveryProviderAccount.update({
      where: { id: accountId },
      data: { inventoryAccountId: null },
      include: { inventoryAccount: true },
    });

    this.logger.log(`Inventory account unlinked: providerAccountId=${accountId}`);

    return account;
  }

  deriveAccountHealth(account: {
    status: string;
    sessionStatus: string;
    cooldownUntil?: Date | null;
  }): AccountHealth {
    if (account.status === DeliveryProviderAccountStatus.DISABLED) {
      return 'DISABLED';
    }

    if (account.sessionStatus === DeliveryProviderSessionStatus.ERROR) {
      return 'CRITICAL';
    }

    if (
      account.sessionStatus === DeliveryProviderSessionStatus.NOT_CONFIGURED ||
      account.sessionStatus === DeliveryProviderSessionStatus.DISCONNECTED ||
      account.sessionStatus === DeliveryProviderSessionStatus.EXPIRED
    ) {
      return 'WARNING';
    }

    if (account.cooldownUntil && account.cooldownUntil > new Date()) {
      return 'WARNING';
    }

    if (
      account.status === DeliveryProviderAccountStatus.ACTIVE &&
      (account.sessionStatus === DeliveryProviderSessionStatus.CONFIGURED ||
        account.sessionStatus === DeliveryProviderSessionStatus.CONNECTED)
    ) {
      return 'HEALTHY';
    }

    return 'UNKNOWN';
  }

  async getSessionDiagnostics(id: string) {
    const account = await this.prisma.deliveryProviderAccount.findUnique({
      where: { id },
      select: {
        id: true,
        providerType: true,
        displayName: true,
        status: true,
        sessionStatus: true,
        lastHealthCheckAt: true,
        lastErrorCode: true,
        lastErrorMessage: true,
        cooldownUntil: true,
      },
    });

    if (!account) {
      throw new NotFoundException(`Delivery provider account not found: ${id}`);
    }

    const health = this.deriveAccountHealth(account);
    const isCooldownActive =
      account.cooldownUntil != null && account.cooldownUntil > new Date();

    this.logger.log(`Session diagnostics requested: providerAccountId=${id}`);

    return {
      id: account.id,
      providerType: account.providerType,
      displayName: account.displayName,
      status: account.status,
      sessionStatus: account.sessionStatus,
      health,
      lastHealthCheckAt: account.lastHealthCheckAt,
      lastErrorCode: account.lastErrorCode,
      lastErrorMessage: account.lastErrorMessage,
      cooldownActive: isCooldownActive,
      cooldownUntil: isCooldownActive ? account.cooldownUntil : null,
      phase: 'Phase 22C',
      message:
        account.providerType === DeliveryProviderAccountType.TELEGRAM_REAL
          ? 'Real Telegram sessions are not implemented in Phase 22C. This is a foundation endpoint only.'
          : 'Mock provider accounts do not have real sessions.',
      capabilities: {
        realSessionSupported: false,
        realDeliverySupported: false,
        configuredManually: account.sessionStatus !== DeliveryProviderSessionStatus.NOT_CONFIGURED,
      },
    };
  }

  // ─── Private helpers ──────────────────────────────────────────────────────

  private async assertAccountExists(id: string) {
    const exists = await this.prisma.deliveryProviderAccount.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!exists) {
      throw new NotFoundException(`Delivery provider account not found: ${id}`);
    }
  }

  private async assertInventoryAccountExists(inventoryAccountId: string) {
    const exists = await this.prisma.inventoryAccount.findUnique({
      where: { id: inventoryAccountId },
      select: { id: true },
    });
    if (!exists) {
      throw new BadRequestException(
        `Inventory account not found: ${inventoryAccountId}`,
      );
    }
  }
}
