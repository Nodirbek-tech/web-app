import { Injectable, Logger } from '@nestjs/common';
import { ProductType, ReferralEventType, ReferralRewardMode } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { ReferralRealtimeService } from './referral-realtime.service';

@Injectable()
export class ReferralRewardEngineService {
  private readonly logger = new Logger(ReferralRewardEngineService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly realtimeService: ReferralRealtimeService,
  ) {}

  async processCompletedOrder(orderId: string): Promise<void> {
    try {
      await this._processCompletedOrder(orderId);
    } catch (err) {
      this.logger.error(
        `Referral reward engine error for order ${orderId}: ${(err as Error).message}`,
      );
    }
  }

  private async _processCompletedOrder(orderId: string): Promise<void> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        user: { select: { id: true, telegramId: true, referredByUserId: true } },
        product: { select: { type: true, amount: true } },
      },
    });
    if (!order) return;
    if (!order.product) return;
    if (!order.user.referredByUserId) return;

    const relationship = await this.prisma.referralRelationship.findUnique({
      where: { invitedUserId: order.user.id },
    });
    if (!relationship) return;
    if (relationship.fraudStatus === 'FLAGGED') return;

    // Idempotency check
    const existingReward = await this.prisma.referralReward.findUnique({
      where: {
        orderId_inviterUserId: {
          orderId: order.id,
          inviterUserId: relationship.inviterUserId,
        },
      },
    });
    if (existingReward) return;

    // First-completed-order policy
    if (relationship.rewardIssued) return;

    const rule = await this.findBestRule(order.product.type, order.product.amount);
    if (!rule) {
      this.logger.log(
        `No matching referral rule for order ${orderId} productType=${order.product.type}`,
      );
      return;
    }

    const rewardStars =
      rule.rewardMode === ReferralRewardMode.FIXED
        ? rule.rewardStars
        : Math.floor((order.product.amount ?? 0) / 100) * rule.rewardStars;

    const inviter = await this.prisma.user.findUnique({
      where: { id: relationship.inviterUserId },
      select: { id: true, telegramId: true, referralTotalEarnedStars: true },
    });
    if (!inviter) return;

    const now = new Date();

    await this.prisma.$transaction([
      this.prisma.referralReward.create({
        data: {
          inviterUserId: relationship.inviterUserId,
          invitedUserId: order.user.id,
          orderId: order.id,
          relationshipId: relationship.id,
          rewardStars,
          status: 'ISSUED',
          reason: `Order completed: ${order.orderNumber}`,
          issuedAt: now,
        },
      }),
      this.prisma.user.update({
        where: { id: relationship.inviterUserId },
        data: {
          referralBonusStars: { increment: rewardStars },
          referralTotalEarnedStars: { increment: rewardStars },
        },
      }),
      this.prisma.referralRelationship.update({
        where: { id: relationship.id },
        data: {
          rewardIssued: true,
          status: 'COMPLETED',
          firstOrderId: order.id,
          firstCompletedOrderAt: now,
        },
      }),
    ]);

    await this.prisma.referralEvent
      .create({
        data: {
          userId: inviter.id,
          inviterUserId: inviter.id,
          invitedUserId: order.user.id,
          orderId: order.id,
          type: ReferralEventType.REWARD_ISSUED,
          message: `Reward of ${rewardStars} stars issued for order ${order.orderNumber}`,
          metadata: { rewardStars, orderId: order.id, orderNumber: order.orderNumber } as any,
        },
      })
      .catch(() => {});

    this.logger.log(
      `Referral reward issued: inviter=${inviter.telegramId} invited=${order.user.telegramId} stars=${rewardStars} order=${orderId}`,
    );

    if (inviter.telegramId) {
      this.realtimeService.publishReferralRewardIssued({
        inviterTelegramId: inviter.telegramId,
        rewardStars,
        totalEarnedStars: (inviter.referralTotalEarnedStars ?? 0) + rewardStars,
        orderId: order.id,
      });
    }
    this.realtimeService.publishAdminReferralRewardIssued({
      inviterTelegramId: inviter.telegramId ?? '',
      invitedTelegramId: order.user.telegramId ?? '',
      rewardStars,
      orderId: order.id,
    });
    this.realtimeService.publishAdminReferralStatsUpdated();
  }

  private async findBestRule(productType: ProductType, starsAmount: number | null) {
    const where: any = { isActive: true, productType };
    if (starsAmount !== null) {
      where.OR = [{ minStarsAmount: null }, { minStarsAmount: { lte: starsAmount } }];
    }
    const rules = await this.prisma.referralRule.findMany({
      where,
      orderBy: [{ minStarsAmount: 'desc' }, { priority: 'desc' }],
    });
    return rules[0] ?? null;
  }
}
