import { Injectable } from '@nestjs/common';
import { RealtimeService } from '../../realtime/realtime.service';

@Injectable()
export class ReferralRealtimeService {
  constructor(private readonly realtime: RealtimeService) {}

  publishReferralInviteTracked(params: {
    inviterTelegramId: string;
    invitedTelegramId: string;
    referralCode: string;
  }): void {
    this.realtime.publishReferralInviteTracked(params);
  }

  publishReferralRewardIssued(params: {
    inviterTelegramId: string;
    rewardStars: number;
    totalEarnedStars: number;
    orderId: string;
  }): void {
    this.realtime.publishReferralRewardIssued(params);
  }

  publishAdminReferralRewardIssued(params: {
    inviterTelegramId: string;
    invitedTelegramId: string;
    rewardStars: number;
    orderId: string;
  }): void {
    this.realtime.publishAdminReferralRewardIssued(params);
  }

  publishAdminReferralFraudFlagged(params: {
    severity: string;
    reason: string;
    inviterTelegramId?: string;
  }): void {
    this.realtime.publishAdminReferralFraudFlagged(params);
  }

  publishAdminReferralStatsUpdated(): void {
    this.realtime.publishAdminReferralStatsUpdated();
  }
}
