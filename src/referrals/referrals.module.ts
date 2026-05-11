import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ReferralsController } from './referrals.controller';
import { ReferralsAdminController } from './referrals.admin.controller';
import { ReferralCodeService } from './services/referral-code.service';
import { ReferralTrackingService } from './services/referral-tracking.service';
import { ReferralRewardEngineService } from './services/referral-reward-engine.service';
import { ReferralFraudService } from './services/referral-fraud.service';
import { ReferralStatsService } from './services/referral-stats.service';
import { ReferralRealtimeService } from './services/referral-realtime.service';

@Module({
  imports: [ConfigModule],
  controllers: [ReferralsController, ReferralsAdminController],
  providers: [
    ReferralCodeService,
    ReferralTrackingService,
    ReferralRewardEngineService,
    ReferralFraudService,
    ReferralStatsService,
    ReferralRealtimeService,
  ],
  exports: [ReferralRewardEngineService, ReferralCodeService],
})
export class ReferralsModule {}
