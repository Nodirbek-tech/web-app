import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class UpdateProviderAccountDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  displayName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  inventoryAccountId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(9999)
  priority?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  supportsStars?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  supportsPremium?: boolean;

  @ApiPropertyOptional({ description: 'Safe metadata only — do not store secrets' })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
