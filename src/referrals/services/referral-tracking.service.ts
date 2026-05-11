import { Injectable, Logger } from '@nestjs/common';
import { ReferralEventType } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { ReferralCodeService } from './referral-code.service';
import { ReferralFraudService } from './referral-fraud.service';
import { ReferralRealtimeService } from './referral-realtime.service';

const REFERRAL_PREFIX = 'ref_';

@Injectable()
export class ReferralTrackingService {
  private readonly logger = new Logger(ReferralTrackingService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly codeService: ReferralCodeService,
    private readonly fraudService: ReferralFraudService,
    private readonly realtimeService: ReferralRealtimeService,
  ) {}

  parseCode(startParam: string): string | null {
    if (!startParam.startsWith(REFERRAL_PREFIX)) return null;
    return startParam.slice(REFERRAL_PREFIX.length).toUpperCase();
  }

  async track(telegramId: string, startParam: string): Promise<{ status: string; message: string }> {
    const code = this.parseCode(startParam);
    if (!code) {
      return { status: 'INVALID', message: 'Invalid referral parameter format' };
    }

    const inviter = await this.codeService.findUserByCode(code);
    if (!inviter) {
      return { status: 'NOT_FOUND', message: 'Referral code not found' };
    }

    const invited = await this.prisma.user.upsert({
      where: { telegramId },
      create: { telegramId },
      update: {},
    });

    const fraudResult = await this.fraudService.checkTrackingFraud({
      inviterUserId: inviter.id,
      invitedUserId: invited.id,
      inviterTelegramId: inviter.telegramId ?? '',
      invitedTelegramId: telegramId,
    });

    if (fraudResult.isFraud) {
      await this.logEvent({
        userId: invited.id,
        inviterUserId: inviter.id,
        invitedUserId: invited.id,
        type: ReferralEventType.RELATIONSHIP_REJECTED,
        message: fraudResult.reason ?? 'Referral rejected',
      });

      if (fraudResult.severity && fraudResult.reason !== 'User already has a referral relationship') {
        const flag = await this.fraudService.createFraudFlag({
          inviterUserId: inviter.id,
          invitedUserId: invited.id,
          severity: fraudResult.severity,
          reason: fraudResult.reason ?? 'Fraud detected',
        });
        this.realtimeService.publishAdminReferralFraudFlagged({
          severity: fraudResult.severity,
          reason: fraudResult.reason ?? 'Fraud detected',
          inviterTelegramId: inviter.telegramId ?? undefined,
        });
      }

      return { status: 'REJECTED', message: fraudResult.reason ?? 'Referral rejected' };
    }

    const relationship = await this.prisma.referralRelationship.create({
      data: {
        inviterUserId: inviter.id,
        invitedUserId: invited.id,
        referralCode: code,
      },
    });

    await this.prisma.user.update({
      where: { id: invited.id },
      data: { referredByUserId: inviter.id },
    });

    await this.logEvent({
      userId: invited.id,
      inviterUserId: inviter.id,
      invitedUserId: invited.id,
      type: ReferralEventType.RELATIONSHIP_CREATED,
      message: `User joined via referral code ${code}`,
      metadata: { relationshipId: relationship.id },
    });

    if (inviter.telegramId) {
      this.realtimeService.publishReferralInviteTracked({
        inviterTelegramId: inviter.telegramId,
        invitedTelegramId: telegramId,
        referralCode: code,
      });
    }

    this.logger.log(`Referral tracked: inviter=${inviter.telegramId} invited=${telegramId} code=${code}`);
    return { status: 'TRACKED', message: 'Referral relationship created successfully' };
  }

  private async logEvent(params: {
    userId?: string;
    inviterUserId?: string;
    invitedUserId?: string;
    orderId?: string;
    type: ReferralEventType;
    message: string;
    metadata?: Record<string, unknown>;
  }) {
    await this.prisma.referralEvent
      .create({
        data: {
          userId: params.userId,
          inviterUserId: params.inviterUserId,
          invitedUserId: params.invitedUserId,
          orderId: params.orderId,
          type: params.type,
          message: params.message,
          metadata: params.metadata as any,
        },
      })
      .catch((err) => this.logger.error(`Failed to log referral event: ${err?.message}`));
  }
}
