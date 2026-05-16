import { IsEnum, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  DeliveryConfirmationStatus,
  DeliveryProviderAccountType,
  DeliveryReconciliationStatus,
} from '@prisma/client';

export class ConfirmationQueryDto {
  @ApiPropertyOptional({ enum: DeliveryConfirmationStatus })
  @IsOptional()
  @IsEnum(DeliveryConfirmationStatus)
  status?: DeliveryConfirmationStatus;

  @ApiPropertyOptional({ enum: DeliveryReconciliationStatus })
  @IsOptional()
  @IsEnum(DeliveryReconciliationStatus)
  reconciliationStatus?: DeliveryReconciliationStatus;

  @ApiPropertyOptional({ enum: DeliveryProviderAccountType })
  @IsOptional()
  @IsEnum(DeliveryProviderAccountType)
  providerType?: DeliveryProviderAccountType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  providerAccountId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  orderId?: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}
