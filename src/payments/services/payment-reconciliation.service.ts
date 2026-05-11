import { Injectable, Logger } from '@nestjs/common';
import { TransactionStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

export interface ReconciliationSummary {
  provider: string;
  from: Date;
  to: Date;
  totalTransactions: number;
  successCount: number;
  failedCount: number;
  cancelledCount: number;
  expiredCount: number;
  pendingCount: number;
  totalAmountUzs: number;
}

@Injectable()
export class PaymentReconciliationService {
  private readonly logger = new Logger(PaymentReconciliationService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getSummary(provider: string, from: Date, to: Date): Promise<ReconciliationSummary> {
    const transactions = await this.prisma.transaction.findMany({
      where: { provider: provider as any, createdAt: { gte: from, lte: to } },
      select: { status: true, amountUzs: true },
    });

    const counts = {
      success: 0, failed: 0, cancelled: 0, expired: 0, pending: 0,
    };
    let totalAmount = 0;

    for (const t of transactions) {
      switch (t.status) {
        case TransactionStatus.SUCCESS:
          counts.success++;
          totalAmount += t.amountUzs;
          break;
        case TransactionStatus.FAILED: counts.failed++; break;
        case TransactionStatus.CANCELLED: counts.cancelled++; break;
        case TransactionStatus.EXPIRED: counts.expired++; break;
        default: counts.pending++; break;
      }
    }

    return {
      provider,
      from,
      to,
      totalTransactions: transactions.length,
      successCount: counts.success,
      failedCount: counts.failed,
      cancelledCount: counts.cancelled,
      expiredCount: counts.expired,
      pendingCount: counts.pending,
      totalAmountUzs: totalAmount,
    };
  }

  async findUnprocessedWebhooks(provider: string, limitHours = 24) {
    const cutoff = new Date(Date.now() - limitHours * 60 * 60 * 1000);
    return this.prisma.webhookLog.findMany({
      where: { provider, processed: false, createdAt: { gte: cutoff } },
      orderBy: { createdAt: 'asc' },
      take: 100,
    });
  }
}
