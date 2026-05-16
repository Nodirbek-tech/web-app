import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class SafetyCooldownDto {
  @ApiPropertyOptional({ example: 15, description: 'Cooldown duration in minutes (1-1440)' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1440)
  minutes?: number;

  @ApiPropertyOptional({ example: 'Too many failures detected' })
  @IsOptional()
  @IsString()
  reason?: string;
}
