import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsObject, IsOptional, IsString, MaxLength } from 'class-validator';

export class ReplayJobDto {
  @ApiPropertyOptional({ description: 'Reason for replaying this failed job', maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;

  @ApiPropertyOptional({
    description: 'Force replay even if job is marked as poison. Default: false.',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  force?: boolean;

  @ApiPropertyOptional({ description: 'Additional metadata to attach to the replay request' })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
