import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  InventoryAccountStatus,
  InventoryLedgerEntryType,
  InventoryProviderType,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { CreateInventoryAccountDto } from './dto/create-inventory-account.dto';
import { AdjustInventoryDto } from './dto/adjust-inventory.dto';

type BalanceSnapshot = {
  availableStars: number;
  reservedStars: number;
  deliveredStars: number;
};

@Injectable()
export class InventoryService {
  private readonly logger = new Logger(InventoryService.name);

  constructor(private readonly prisma: PrismaService) {}

  async listAccounts() {
    return this.prisma.inventoryAccount.findMany({
      orderBy: { createdAt: 'asc' },
      include: {
        _count: { select: { ledgerEntries: true } },
      },
    });
  }

  async createAccount(dto: CreateInventoryAccountDto) {
    const {
      name,
      providerType = InventoryProviderType.MOCK,
      availableStars = 0,
      lowBalanceThreshold = 100,
      metadata,
    } = dto;

    return this.prisma.$transaction(async (tx) => {
      const account = await tx.inventoryAccount.create({
        data: {
          name,
          providerType,
          availableStars,
          lowBalanceThreshold,
          metadata: metadata as Prisma.InputJsonValue,
        },
      });

      if (availableStars > 0) {
        const before: BalanceSnapshot = { availableStars: 0, reservedStars: 0, deliveredStars: 0 };
        const after: BalanceSnapshot = { availableStars, reservedStars: 0, deliveredStars: 0 };

        await tx.inventoryLedgerEntry.create({
          data: {
            inventoryAccountId: account.id,
            type: InventoryLedgerEntryType.STOCK_IN,
            amount: availableStars,
            balanceBefore: before as unknown as Prisma.InputJsonValue,
            balanceAfter: after as unknown as Prisma.InputJsonValue,
            metadata: { reason: 'Initial stock on account creation' } as Prisma.InputJsonValue,
          },
        });
      }

      return account;
    });
  }

  async getLedger(accountId?: string, limit = 50, offset = 0) {
    const where: Prisma.InventoryLedgerEntryWhereInput = accountId
      ? { inventoryAccountId: accountId }
      : {};

    const [entries, total] = await Promise.all([
      this.prisma.inventoryLedgerEntry.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: offset,
        take: limit,
        include: {
          inventoryAccount: { select: { id: true, name: true } },
        },
      }),
      this.prisma.inventoryLedgerEntry.count({ where }),
    ]);

    return { data: entries, meta: { total, limit, offset } };
  }

  async adjustAccount(id: string, dto: AdjustInventoryDto) {
    const { amount, reason, referenceType, referenceId, metadata } = dto;

    if (!Number.isInteger(amount) || amount === 0) {
      throw new BadRequestException('amount must be a non-zero integer');
    }

    return this.prisma.$transaction(async (tx) => {
      const account = await tx.inventoryAccount.findUnique({ where: { id } });
      if (!account) throw new NotFoundException(`InventoryAccount ${id} not found`);

      const newAvailable = account.availableStars + amount;
      if (newAvailable < 0) {
        throw new BadRequestException(
          `Adjustment would result in negative balance (current: ${account.availableStars}, delta: ${amount})`,
        );
      }

      const before: BalanceSnapshot = {
        availableStars: account.availableStars,
        reservedStars: account.reservedStars,
        deliveredStars: account.deliveredStars,
      };
      const after: BalanceSnapshot = {
        availableStars: newAvailable,
        reservedStars: account.reservedStars,
        deliveredStars: account.deliveredStars,
      };

      const updated = await tx.inventoryAccount.update({
        where: { id },
        data: { availableStars: newAvailable },
      });

      await tx.inventoryLedgerEntry.create({
        data: {
          inventoryAccountId: id,
          type: InventoryLedgerEntryType.ADJUSTMENT,
          amount,
          referenceType,
          referenceId,
          balanceBefore: before as unknown as Prisma.InputJsonValue,
          balanceAfter: after as unknown as Prisma.InputJsonValue,
          metadata: { reason, ...(metadata ?? {}) } as Prisma.InputJsonValue,
        },
      });

      return updated;
    });
  }

  async reserveStars(
    id: string,
    amount: number,
    referenceType?: string,
    referenceId?: string,
  ) {
    this.validatePositiveInt(amount, 'reserve amount');

    return this.prisma.$transaction(async (tx) => {
      const account = await tx.inventoryAccount.findUnique({ where: { id } });
      if (!account) throw new NotFoundException(`InventoryAccount ${id} not found`);
      if (account.status !== InventoryAccountStatus.ACTIVE) {
        throw new BadRequestException(
          `Account ${id} is ${account.status} and cannot accept reservations`,
        );
      }
      if (account.availableStars < amount) {
        throw new BadRequestException(
          `Insufficient available stars (available: ${account.availableStars}, requested: ${amount})`,
        );
      }

      const before: BalanceSnapshot = {
        availableStars: account.availableStars,
        reservedStars: account.reservedStars,
        deliveredStars: account.deliveredStars,
      };
      const after: BalanceSnapshot = {
        availableStars: account.availableStars - amount,
        reservedStars: account.reservedStars + amount,
        deliveredStars: account.deliveredStars,
      };

      const updated = await tx.inventoryAccount.update({
        where: { id },
        data: {
          availableStars: after.availableStars,
          reservedStars: after.reservedStars,
        },
      });

      await tx.inventoryLedgerEntry.create({
        data: {
          inventoryAccountId: id,
          type: InventoryLedgerEntryType.RESERVE,
          amount,
          referenceType,
          referenceId,
          balanceBefore: before as unknown as Prisma.InputJsonValue,
          balanceAfter: after as unknown as Prisma.InputJsonValue,
        },
      });

      return updated;
    });
  }

  async releaseStars(
    id: string,
    amount: number,
    referenceType?: string,
    referenceId?: string,
  ) {
    this.validatePositiveInt(amount, 'release amount');

    return this.prisma.$transaction(async (tx) => {
      const account = await tx.inventoryAccount.findUnique({ where: { id } });
      if (!account) throw new NotFoundException(`InventoryAccount ${id} not found`);
      if (account.reservedStars < amount) {
        throw new BadRequestException(
          `Insufficient reserved stars (reserved: ${account.reservedStars}, requested: ${amount})`,
        );
      }

      const before: BalanceSnapshot = {
        availableStars: account.availableStars,
        reservedStars: account.reservedStars,
        deliveredStars: account.deliveredStars,
      };
      const after: BalanceSnapshot = {
        availableStars: account.availableStars + amount,
        reservedStars: account.reservedStars - amount,
        deliveredStars: account.deliveredStars,
      };

      const updated = await tx.inventoryAccount.update({
        where: { id },
        data: {
          availableStars: after.availableStars,
          reservedStars: after.reservedStars,
        },
      });

      await tx.inventoryLedgerEntry.create({
        data: {
          inventoryAccountId: id,
          type: InventoryLedgerEntryType.RELEASE,
          amount,
          referenceType,
          referenceId,
          balanceBefore: before as unknown as Prisma.InputJsonValue,
          balanceAfter: after as unknown as Prisma.InputJsonValue,
        },
      });

      return updated;
    });
  }

  async deliverStars(
    id: string,
    amount: number,
    referenceType?: string,
    referenceId?: string,
  ) {
    this.validatePositiveInt(amount, 'deliver amount');

    return this.prisma.$transaction(async (tx) => {
      const account = await tx.inventoryAccount.findUnique({ where: { id } });
      if (!account) throw new NotFoundException(`InventoryAccount ${id} not found`);
      if (account.status !== InventoryAccountStatus.ACTIVE) {
        throw new BadRequestException(
          `Account ${id} is ${account.status} and cannot deliver`,
        );
      }
      if (account.reservedStars < amount) {
        throw new BadRequestException(
          `Insufficient reserved stars for delivery (reserved: ${account.reservedStars}, requested: ${amount})`,
        );
      }

      const before: BalanceSnapshot = {
        availableStars: account.availableStars,
        reservedStars: account.reservedStars,
        deliveredStars: account.deliveredStars,
      };
      const after: BalanceSnapshot = {
        availableStars: account.availableStars,
        reservedStars: account.reservedStars - amount,
        deliveredStars: account.deliveredStars + amount,
      };

      const updated = await tx.inventoryAccount.update({
        where: { id },
        data: {
          reservedStars: after.reservedStars,
          deliveredStars: after.deliveredStars,
        },
      });

      await tx.inventoryLedgerEntry.create({
        data: {
          inventoryAccountId: id,
          type: InventoryLedgerEntryType.DELIVER,
          amount,
          referenceType,
          referenceId,
          balanceBefore: before as unknown as Prisma.InputJsonValue,
          balanceAfter: after as unknown as Prisma.InputJsonValue,
        },
      });

      return updated;
    });
  }

  async findBestAccountForReservation(amountNeeded: number) {
    this.validatePositiveInt(amountNeeded, 'amountNeeded');

    const account = await this.prisma.inventoryAccount.findFirst({
      where: {
        status: InventoryAccountStatus.ACTIVE,
        availableStars: { gte: amountNeeded },
      },
      orderBy: { availableStars: 'desc' },
    });

    return account ?? null;
  }

  private validatePositiveInt(value: number, field: string) {
    if (!Number.isInteger(value) || value <= 0) {
      throw new BadRequestException(`${field} must be a positive integer`);
    }
  }
}
