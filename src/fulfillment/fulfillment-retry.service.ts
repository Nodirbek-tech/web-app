import { Injectable } from '@nestjs/common';
import { FulfillmentLog } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class FulfillmentRetryService {
  constructor(private readonly prisma: PrismaService) {}

  canRetry(log: FulfillmentLog): boolean {
    return log.attemptNumber < log.maxAttempts;
  }

  async createRetryLog(failedLog: FulfillmentLog): Promise<FulfillmentLog> {
    await this.prisma.fulfillmentLog.update({
      where: { id: failedLog.id },
      data: { status: 'RETRYING' },
    });

    return this.prisma.fulfillmentLog.create({
      data: {
        orderId: failedLog.orderId,
        type: failedLog.type,
        status: 'PENDING',
        telegramUserId: failedLog.telegramUserId,
        quantity: failedLog.quantity,
        premiumMonths: failedLog.premiumMonths,
        attemptNumber: failedLog.attemptNumber + 1,
        maxAttempts: failedLog.maxAttempts,
        provider: failedLog.provider,
      },
    });
  }
}
