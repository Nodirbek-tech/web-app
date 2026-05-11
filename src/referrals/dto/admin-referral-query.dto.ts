import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { ReferralFraudStatus, ReferralRewardStatus, ReferralStatus, ReferralEventType, FraudSeverity, FraudFlagStatus } from '@prisma/client';
import { PaginationDto } from '../../common/dto/pagination.dto';

export class AdminReferralRelationshipsQueryDto extends PaginationDto {
  @ApiPropertyOptional() @IsOptional() @IsString() inviterTelegramId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() invitedTelegramId?: string;
  @ApiPropertyOptional({ enum: ReferralStatus }) @IsOptional() @IsEnum(ReferralStatus) status?: ReferralStatus;
  @ApiPropertyOptional({ enum: ReferralFraudStatus }) @IsOptional() @IsEnum(ReferralFraudStatus) fraudStatus?: ReferralFraudStatus;
  @ApiPropertyOptional() @IsOptional() @IsString() dateFrom?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() dateTo?: string;
}

export class AdminReferralRewardsQueryDto extends PaginationDto {
  @ApiPropertyOptional({ enum: ReferralRewardStatus }) @IsOptional() @IsEnum(ReferralRewardStatus) status?: ReferralRewardStatus;
  @ApiPropertyOptional() @IsOptional() @IsString() inviterTelegramId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() orderNumber?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() dateFrom?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() dateTo?: string;
}

export class AdminReferralEventsQueryDto extends PaginationDto {
  @ApiPropertyOptional({ enum: ReferralEventType }) @IsOptional() @IsEnum(ReferralEventType) type?: ReferralEventType;
  @ApiPropertyOptional() @IsOptional() @IsString() userId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() dateFrom?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() dateTo?: string;
}

export class AdminFraudFlagsQueryDto extends PaginationDto {
  @ApiPropertyOptional({ enum: FraudSeverity }) @IsOptional() @IsEnum(FraudSeverity) severity?: FraudSeverity;
  @ApiPropertyOptional({ enum: FraudFlagStatus }) @IsOptional() @IsEnum(FraudFlagStatus) status?: FraudFlagStatus;
}

export class AdminLeaderboardQueryDto {
  @ApiPropertyOptional({ default: '10' }) @IsOptional() @IsString() limit?: string;
  @ApiPropertyOptional({ enum: ['all', 'today', 'week', 'month'], default: 'all' }) @IsOptional() @IsString() period?: string;
}
