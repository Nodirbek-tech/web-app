import { IsEnum, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DeliveryReconciliationStatus } from '@prisma/client';

export class ReconcileConfirmationDto {
  @ApiProperty({ enum: [DeliveryReconciliationStatus.RECONCILED, DeliveryReconciliationStatus.MISMATCH, DeliveryReconciliationStatus.FAILED] })
  @IsEnum(DeliveryReconciliationStatus)
  status: DeliveryReconciliationStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}
