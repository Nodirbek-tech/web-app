import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { PaymentProvider, TransactionStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class PaymentExpirationService {
  private readonly logger = new Logger(PaymentExpirationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  @Cron(CronExpression.EVERY_5_MINUTES)
  async expireStaleTransactions(): Promise<void> {
    const ttlMinutes = this.config.get<number>('payment.sessionTtlMinutes', 30);
    const cutoff = new Date(Date.now() - ttlMinutes * 60 * 1000);

    const stale = await this.prisma.transaction.findMany({
      where: {
        status: { in: [TransactionStatus.PENDING, TransactionStatus.INITIATED] },
        provider: { not: PaymentProvider.MOCK },
        createdAt: { lt: cutoff },
      },
      select: { id: true, orderId: true, provider: true },
    });

    if (stale.length === 0) return;

    for (const txn of stale) {
      await this.prisma.transaction.update({
        where: { id: txn.id },
        data: {
          status: TransactionStatus.EXPIRED,
          failureReason: `Payment session expired after ${ttlMinutes} minutes`,
        },
      });
    }

    this.logger.log(`Expired ${stale.length} stale transaction(s) (TTL=${ttlMinutes}min)`);
  }
}
