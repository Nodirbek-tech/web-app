import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { InventoryProviderType } from '@prisma/client';

export class CreateInventoryAccountDto {
  @ApiProperty({ example: 'Provider 1' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional({ enum: InventoryProviderType, default: InventoryProviderType.MOCK })
  @IsOptional()
  @IsEnum(InventoryProviderType)
  providerType?: InventoryProviderType;

  @ApiPropertyOptional({ example: 0, description: 'Initial available stars balance' })
  @IsOptional()
  @IsInt()
  @Min(0)
  availableStars?: number;

  @ApiPropertyOptional({ example: 100, description: 'Alert threshold for low balance' })
  @IsOptional()
  @IsInt()
  @Min(0)
  lowBalanceThreshold?: number;

  @ApiPropertyOptional({ description: 'Arbitrary metadata' })
  @IsOptional()
  metadata?: Record<string, unknown>;
}
