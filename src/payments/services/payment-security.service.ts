import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

interface SuspiciousWebhookLog {
  reason: string;
  providerTransactionId?: string;
  ipAddress?: string;
  detail?: string;
  timestamp: Date;
}

@Injectable()
export class PaymentSecurityService {
  private readonly logger = new Logger(PaymentSecurityService.name);
  private readonly suspiciousLog: SuspiciousWebhookLog[] = [];

  constructor(private readonly prisma: PrismaService) {}

  validateAmount(received: number, expected: number, toleranceUzs = 0): boolean {
    return Math.abs(received - expected) <= toleranceUzs;
  }

  validateAmountTiyin(receivedTiyin: number, expectedUzs: number): boolean {
    return receivedTiyin === expectedUzs * 100;
  }

  logSuspicious(
    reason: string,
    providerTransactionId?: string,
    ipAddress?: string,
    detail?: string,
  ): void {
    const entry: SuspiciousWebhookLog = {
      reason,
      providerTransactionId,
      ipAddress,
      detail,
      timestamp: new Date(),
    };
    this.suspiciousLog.push(entry);
    this.logger.warn(
      `Suspicious webhook: reason=${reason} txn=${providerTransactionId ?? 'n/a'} ip=${ipAddress ?? 'n/a'} detail=${detail ?? ''}`,
    );
  }

  isSuspiciousIp(_ipAddress: string): boolean {
    // Placeholder: integrate with blocklist if needed
    return false;
  }

  async logWebhookEvent(
    provider: string,
    providerTransactionId: string | undefined,
    payload: Record<string, unknown>,
    headers: Record<string, string>,
    ipAddress: string | undefined,
    signatureValid: boolean,
  ): Promise<string> {
    const log = await this.prisma.webhookLog.create({
      data: {
        provider,
        providerTransactionId,
        payload: payload as any,
        headers: headers as any,
        ipAddress,
        isVerified: signatureValid,
        receivedAt: new Date(),
      },
    });
    return log.id;
  }

  async markWebhookProcessed(
    webhookLogId: string,
    processed: boolean,
    processingError?: string,
  ): Promise<void> {
    await this.prisma.webhookLog.update({
      where: { id: webhookLogId },
      data: {
        processed,
        processedAt: new Date(),
        ...(processingError ? { errorMessage: processingError } : {}),
      },
    });
  }
}
