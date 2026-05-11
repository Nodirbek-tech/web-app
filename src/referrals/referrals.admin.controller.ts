import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { Roles, RolesGuard } from '../common/guards/roles.guard';
import { AdminRole } from '../common/enums/user-role.enum';
import { PrismaService } from '../database/prisma.service';
import { ReferralStatsService } from './services/referral-stats.service';
import { ReferralFraudService } from './services/referral-fraud.service';
import {
  AdminFraudFlagsQueryDto,
  AdminLeaderboardQueryDto,
  AdminReferralEventsQueryDto,
  AdminReferralRelationshipsQueryDto,
  AdminReferralRewardsQueryDto,
} from './dto/admin-referral-query.dto';
import { CreateReferralRuleDto, UpdateReferralRuleDto } from './dto/update-referral-rule.dto';
import { ReviewFraudFlagDto } from './dto/review-fraud-flag.dto';

@ApiTags('Admin - Referrals')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(AdminRole.ADMIN, AdminRole.SUPER_ADMIN)
@Controller('admin/referrals')
export class ReferralsAdminController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly statsService: ReferralStatsService,
    private readonly fraudService: ReferralFraudService,
  ) {}

  @Get('overview')
  @ApiOperation({ summary: 'Referral program overview statistics' })
  getOverview() {
    return this.statsService.getAdminOverview();
  }

  @Get('relationships')
  @ApiOperation({ summary: 'List referral relationships with filters' })
  async getRelationships(@Query() q: AdminReferralRelationshipsQueryDto) {
    const page = q.page ?? 1;
    const limit = q.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (q.status) where.status = q.status;
    if (q.fraudStatus) where.fraudStatus = q.fraudStatus;
    if (q.dateFrom || q.dateTo) {
      where.createdAt = {};
      if (q.dateFrom) where.createdAt.gte = new Date(q.dateFrom);
      if (q.dateTo) where.createdAt.lte = new Date(q.dateTo);
    }
    if (q.inviterTelegramId) {
      const u = await this.prisma.user.findUnique({
        where: { telegramId: q.inviterTelegramId },
        select: { id: true },
      });
      if (u) where.inviterUserId = u.id;
    }
    if (q.invitedTelegramId) {
      const u = await this.prisma.user.findUnique({
        where: { telegramId: q.invitedTelegramId },
        select: { id: true },
      });
      if (u) where.invitedUserId = u.id;
    }

    const [data, total] = await Promise.all([
      this.prisma.referralRelationship.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          inviter: { select: { id: true, telegramId: true, firstName: true, lastName: true, username: true } },
          invited: { select: { id: true, telegramId: true, firstName: true, lastName: true, username: true } },
        },
      }),
      this.prisma.referralRelationship.count({ where }),
    ]);

    return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  @Get('rewards')
  @ApiOperation({ summary: 'List referral rewards' })
  async getRewards(@Query() q: AdminReferralRewardsQueryDto) {
    const page = q.page ?? 1;
    const limit = q.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (q.status) where.status = q.status;
    if (q.dateFrom || q.dateTo) {
      where.createdAt = {};
      if (q.dateFrom) where.createdAt.gte = new Date(q.dateFrom);
      if (q.dateTo) where.createdAt.lte = new Date(q.dateTo);
    }
    if (q.inviterTelegramId) {
      const u = await this.prisma.user.findUnique({
        where: { telegramId: q.inviterTelegramId },
        select: { id: true },
      });
      if (u) where.inviterUserId = u.id;
    }

    const [data, total] = await Promise.all([
      this.prisma.referralReward.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          inviter: { select: { id: true, telegramId: true, firstName: true, lastName: true, username: true } },
        },
      }),
      this.prisma.referralReward.count({ where }),
    ]);

    return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  @Get('events')
  @ApiOperation({ summary: 'List referral audit events' })
  async getEvents(@Query() q: AdminReferralEventsQueryDto) {
    const page = q.page ?? 1;
    const limit = q.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (q.type) where.type = q.type;
    if (q.userId) where.userId = q.userId;
    if (q.dateFrom || q.dateTo) {
      where.createdAt = {};
      if (q.dateFrom) where.createdAt.gte = new Date(q.dateFrom);
      if (q.dateTo) where.createdAt.lte = new Date(q.dateTo);
    }

    const [data, total] = await Promise.all([
      this.prisma.referralEvent.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.referralEvent.count({ where }),
    ]);

    return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  @Get('fraud-flags')
  @ApiOperation({ summary: 'List fraud flags' })
  async getFraudFlags(@Query() q: AdminFraudFlagsQueryDto) {
    const page = q.page ?? 1;
    const limit = q.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (q.severity) where.severity = q.severity;
    if (q.status) where.status = q.status;

    const [data, total] = await Promise.all([
      this.prisma.referralFraudFlag.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.referralFraudFlag.count({ where }),
    ]);

    return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  @Patch('fraud-flags/:id/review')
  @ApiOperation({ summary: 'Review a fraud flag (dismiss, confirm, or mark reviewed)' })
  @ApiParam({ name: 'id', type: String })
  async reviewFraudFlag(@Param('id') id: string, @Body() dto: ReviewFraudFlagDto) {
    const flag = await this.prisma.referralFraudFlag.findUnique({ where: { id } });
    if (!flag) throw new NotFoundException(`Fraud flag ${id} not found`);
    return this.fraudService.reviewFlag(id, dto.status);
  }

  @Get('leaderboard')
  @ApiOperation({ summary: 'Top inviters leaderboard' })
  async getLeaderboard(@Query() q: AdminLeaderboardQueryDto) {
    const limit = parseInt(q.limit ?? '10', 10);
    const period = q.period ?? 'all';
    return this.statsService.getLeaderboard(limit, period);
  }

  @Get('rules')
  @ApiOperation({ summary: 'List all referral reward rules' })
  getRules() {
    return this.prisma.referralRule.findMany({
      orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }],
    });
  }

  @Post('rules')
  @ApiOperation({ summary: 'Create a new referral reward rule' })
  createRule(@Body() dto: CreateReferralRuleDto) {
    return this.prisma.referralRule.create({ data: dto });
  }

  @Patch('rules/:id')
  @ApiOperation({ summary: 'Update a referral reward rule' })
  @ApiParam({ name: 'id', type: String })
  async updateRule(@Param('id') id: string, @Body() dto: UpdateReferralRuleDto) {
    const rule = await this.prisma.referralRule.findUnique({ where: { id } });
    if (!rule) throw new NotFoundException(`Rule ${id} not found`);
    return this.prisma.referralRule.update({ where: { id }, data: dto });
  }

  @Delete('rules/:id')
  @ApiOperation({ summary: 'Delete a referral reward rule' })
  @ApiParam({ name: 'id', type: String })
  async deleteRule(@Param('id') id: string) {
    const rule = await this.prisma.referralRule.findUnique({ where: { id } });
    if (!rule) throw new NotFoundException(`Rule ${id} not found`);
    await this.prisma.referralRule.delete({ where: { id } });
    return { deleted: true };
  }
}
