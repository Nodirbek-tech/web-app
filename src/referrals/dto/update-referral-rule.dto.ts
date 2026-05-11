import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { ProductType, ReferralRewardMode } from '@prisma/client';

export class CreateReferralRuleDto {
  @ApiProperty({ example: 'Stars 100+' }) @IsString() name: string;
  @ApiProperty({ enum: ProductType }) @IsEnum(ProductType) productType: ProductType;
  @ApiPropertyOptional({ example: 100 }) @IsOptional() @IsInt() @Min(0) minStarsAmount?: number;
  @ApiProperty({ example: 5 }) @IsInt() @Min(1) rewardStars: number;
  @ApiPropertyOptional({ enum: ReferralRewardMode, default: ReferralRewardMode.FIXED }) @IsOptional() @IsEnum(ReferralRewardMode) rewardMode?: ReferralRewardMode;
  @ApiPropertyOptional({ default: true }) @IsOptional() @IsBoolean() isActive?: boolean;
  @ApiPropertyOptional({ default: 0 }) @IsOptional() @IsInt() @Min(0) priority?: number;
}

export class UpdateReferralRuleDto {
  @ApiPropertyOptional() @IsOptional() @IsString() name?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) minStarsAmount?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) rewardStars?: number;
  @ApiPropertyOptional({ enum: ReferralRewardMode }) @IsOptional() @IsEnum(ReferralRewardMode) rewardMode?: ReferralRewardMode;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isActive?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) priority?: number;
}
