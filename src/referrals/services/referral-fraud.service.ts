import { Injectable, Logger } from '@nestjs/common';
import { FraudSeverity } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class ReferralFraudService {
  private readonly logger = new Logger(ReferralFraudService.name);

  constructor(private readonly prisma: PrismaService) {}

  async checkTrackingFraud(params: {
    inviterUserId: string;
    invitedUserId: string;
    inviterTelegramId: string;
    invitedTelegramId: string;
  }): Promise<{ isFraud: boolean; reason?: string; severity?: FraudSeverity }> {
    if (params.inviterUserId === params.invitedUserId) {
      return { isFraud: true, reason: 'Self-referral detected', severity: FraudSeverity.HIGH };
    }
    if (params.inviterTelegramId && params.inviterTelegramId === params.invitedTelegramId) {
      return { isFraud: true, reason: 'Same Telegram ID self-referral', severity: FraudSeverity.HIGH };
    }

    const existing = await this.prisma.referralRelationship.findUnique({
      where: { invitedUserId: params.invitedUserId },
    });
    if (existing) {
      return { isFraud: true, reason: 'User already has a referral relationship', severity: FraudSeverity.LOW };
    }

    const recentCount = await this.prisma.referralRelationship.count({
      where: {
        inviterUserId: params.inviterUserId,
        createdAt: { gte: new Date(Date.now() - 86_400_000) },
      },
    });
    if (recentCount >= 50) {
      return {
        isFraud: true,
        reason: `Suspicious high referral volume: ${recentCount} invites in 24h`,
        severity: FraudSeverity.HIGH,
      };
    }
    if (recentCount >= 20) {
      await this.createFraudFlag({
        inviterUserId: params.inviterUserId,
        invitedUserId: params.invitedUserId,
        severity: FraudSeverity.MEDIUM,
        reason: `Elevated referral volume: ${recentCount} invites in 24h`,
      });
    }

    return { isFraud: false };
  }

  async createFraudFlag(params: {
    relationshipId?: string;
    userId?: string;
    inviterUserId?: string;
    invitedUserId?: string;
    severity: FraudSeverity;
    reason: string;
    metadata?: Record<string, unknown>;
  }) {
    const flag = await this.prisma.referralFraudFlag.create({
      data: {
        relationshipId: params.relationshipId,
        userId: params.userId,
        inviterUserId: params.inviterUserId,
        invitedUserId: params.invitedUserId,
        severity: params.severity,
        reason: params.reason,
        metadata: params.metadata as any,
      },
    });
    this.logger.warn(`Fraud flag created: ${params.reason} severity=${params.severity}`);
    return flag;
  }

  async reviewFlag(id: string, status: 'REVIEWED' | 'DISMISSED' | 'CONFIRMED') {
    return this.prisma.referralFraudFlag.update({
      where: { id },
      data: { status, reviewedAt: new Date() },
    });
  }
}
