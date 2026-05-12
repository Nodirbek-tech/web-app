import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsOptional, IsString, Min } from 'class-validator';

export class AdjustInventoryDto {
  @ApiProperty({ example: 500, description: 'Number of stars to add (positive) or remove (negative via separate endpoint)' })
  @IsInt()
  @IsNotEmpty()
  amount: number;

  @ApiPropertyOptional({ example: 'Manual top-up', description: 'Reason for adjustment' })
  @IsOptional()
  @IsString()
  reason?: string;

  @ApiPropertyOptional({ description: 'Optional reference type (e.g. ORDER, MANUAL)' })
  @IsOptional()
  @IsString()
  referenceType?: string;

  @ApiPropertyOptional({ description: 'Optional reference ID' })
  @IsOptional()
  @IsString()
  referenceId?: string;

  @ApiPropertyOptional({ description: 'Arbitrary metadata' })
  @IsOptional()
  metadata?: Record<string, unknown>;
}
