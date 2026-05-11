import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { Public } from '../common/decorators/public.decorator';
import { PrismaService } from '../database/prisma.service';
import { ReferralCodeService } from './services/referral-code.service';
import { ReferralTrackingService } from './services/referral-tracking.service';
import { ReferralStatsService } from './services/referral-stats.service';
import { TrackReferralDto } from './dto/track-referral.dto';

@ApiTags('Referrals')
@Public()
@Controller('referrals')
export class ReferralsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly codeService: ReferralCodeService,
    private readonly trackingService: ReferralTrackingService,
    private readonly statsService: ReferralStatsService,
    private readonly config: ConfigService,
  ) {}

  @Get('me')
  @ApiOperation({ summary: 'Get referral info for current user by telegramId' })
  @ApiQuery({ name: 'telegramId', required: true, type: String })
  async getMe(@Query('telegramId') telegramId: string) {
    if (!telegramId) return { referralCode: null, referralLink: null };

    const user = await this.prisma.user.findUnique({ where: { telegramId } });
    if (!user) return { referralCode: null, referralLink: null };

    const code = await this.codeService.ensureUserHasCode(user.id);
    const botUsername = this.config.get<string>('telegram.botUsername') ?? 'starpay_bot';
    const appName = this.config.get<string>('telegram.miniAppName') ?? 'starpay';
    const referralLink = `https://t.me/${botUsername}/${appName}?startapp=ref_${code}`;

    const stats = await this.statsService.getUserStats(user.id);
    return { ...stats, referralCode: code, referralLink };
  }

  @Post('track')
  @ApiOperation({ summary: 'Track referral start_param from Telegram Mini App' })
  async track(@Body() dto: TrackReferralDto) {
    return this.trackingService.track(dto.telegramId, dto.startParam);
  }

  @Get('stats')
  @ApiOperation({ summary: 'Get referral statistics for user' })
  @ApiQuery({ name: 'telegramId', required: true, type: String })
  async getStats(@Query('telegramId') telegramId: string) {
    if (!telegramId) return null;
    const user = await this.prisma.user.findUnique({ where: { telegramId } });
    if (!user) return null;
    return this.statsService.getUserStats(user.id);
  }

  @Get('history')
  @ApiOperation({ summary: 'Get referral event history for user' })
  @ApiQuery({ name: 'telegramId', required: true, type: String })
  async getHistory(@Query('telegramId') telegramId: string) {
    if (!telegramId) return [];
    const user = await this.prisma.user.findUnique({ where: { telegramId } });
    if (!user) return [];
    return this.prisma.referralEvent.findMany({
      where: { OR: [{ inviterUserId: user.id }, { userId: user.id }] },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }
}
