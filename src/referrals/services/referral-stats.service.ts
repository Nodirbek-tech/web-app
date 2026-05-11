import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class ReferralStatsService {
  constructor(private readonly prisma: PrismaService) {}

  async getUserStats(userId: string) {
    const [user, totalInvites, completedReferrals, pendingRewards, history] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          referralCode: true,
          referralBonusStars: true,
          referralTotalEarnedStars: true,
        },
      }),
      this.prisma.referralRelationship.count({ where: { inviterUserId: userId } }),
      this.prisma.referralRelationship.count({
        where: { inviterUserId: userId, status: 'COMPLETED' },
      }),
      this.prisma.referralReward.count({
        where: { inviterUserId: userId, status: 'PENDING' },
      }),
      this.prisma.referralEvent.findMany({
        where: { OR: [{ inviterUserId: userId }, { userId }] },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
    ]);

    return {
      referralCode: user?.referralCode ?? null,
      totalInvites,
      completedOrders: completedReferrals,
      totalEarnedStars: user?.referralTotalEarnedStars ?? 0,
      bonusStars: user?.referralBonusStars ?? 0,
      pendingRewards,
      conversionRate:
        totalInvites > 0 ? Math.round((completedReferrals / totalInvites) * 100) : 0,
      history,
    };
  }

  async getAdminOverview() {
    const [totalReferralUsers, totalInvited, totalCompleted, rewardsSum, suspiciousCount] =
      await Promise.all([
        this.prisma.user.count({ where: { referralCode: { not: null } } }),
        this.prisma.referralRelationship.count(),
        this.prisma.referralRelationship.count({ where: { status: 'COMPLETED' } }),
        this.prisma.referralReward.aggregate({
          _sum: { rewardStars: true },
          where: { status: 'ISSUED' },
        }),
        this.prisma.referralFraudFlag.count({ where: { status: 'OPEN' } }),
      ]);

    return {
      totalReferralUsers,
      totalInvited,
      totalCompleted,
      totalRewardStarsIssued: rewardsSum._sum.rewardStars ?? 0,
      openFraudFlags: suspiciousCount,
      conversionRate:
        totalInvited > 0 ? Math.round((totalCompleted / totalInvited) * 100) : 0,
    };
  }

  async getLeaderboard(limit: number, period: string) {
    const dateFrom = this.getPeriodDate(period);
    const whereClause: any = { status: 'COMPLETED' };
    if (dateFrom) whereClause.createdAt = { gte: dateFrom };

    const topInviters = await this.prisma.referralRelationship.groupBy({
      by: ['inviterUserId'],
      where: whereClause,
      _count: { _all: true },
      orderBy: { _count: { inviterUserId: 'desc' } },
      take: limit,
    });

    const inviterIds = topInviters.map((r) => r.inviterUserId);
    const users = await this.prisma.user.findMany({
      where: { id: { in: inviterIds } },
      select: {
        id: true,
        telegramId: true,
        firstName: true,
        lastName: true,
        username: true,
        referralTotalEarnedStars: true,
      },
    });

    return topInviters.map((r) => ({
      ...users.find((u) => u.id === r.inviterUserId),
      completedReferrals: r._count._all,
    }));
  }

  private getPeriodDate(period: string): Date | null {
    const now = new Date();
    if (period === 'today') {
      now.setHours(0, 0, 0, 0);
      return now;
    }
    if (period === 'week') return new Date(Date.now() - 7 * 86_400_000);
    if (period === 'month') return new Date(Date.now() - 30 * 86_400_000);
    return null;
  }
}
