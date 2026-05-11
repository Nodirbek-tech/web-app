import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FulfillmentLog, FulfillmentStatus, FulfillmentType } from '@prisma/client';

export class FulfillmentResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  orderId: string;

  @ApiProperty({ enum: FulfillmentType })
  type: FulfillmentType;

  @ApiProperty({ enum: FulfillmentStatus })
  status: FulfillmentStatus;

  @ApiPropertyOptional()
  telegramUserId?: string | null;

  @ApiPropertyOptional()
  quantity?: number | null;

  @ApiPropertyOptional()
  premiumMonths?: number | null;

  @ApiProperty()
  attemptNumber: number;

  @ApiProperty()
  maxAttempts: number;

  @ApiProperty()
  provider: string;

  @ApiPropertyOptional()
  providerRequestId?: string | null;

  @ApiPropertyOptional()
  providerResponseId?: string | null;

  @ApiPropertyOptional()
  errorCode?: string | null;

  @ApiPropertyOptional()
  errorMessage?: string | null;

  @ApiPropertyOptional()
  startedAt?: Date | null;

  @ApiPropertyOptional()
  completedAt?: Date | null;

  @ApiPropertyOptional()
  failedAt?: Date | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  static from(log: FulfillmentLog): FulfillmentResponseDto {
    return {
      id: log.id,
      orderId: log.orderId,
      type: log.type,
      status: log.status,
      telegramUserId: log.telegramUserId,
      quantity: log.quantity,
      premiumMonths: log.premiumMonths,
      attemptNumber: log.attemptNumber,
      maxAttempts: log.maxAttempts,
      provider: log.provider,
      providerRequestId: log.providerRequestId,
      providerResponseId: log.providerResponseId,
      errorCode: log.errorCode,
      errorMessage: log.errorMessage,
      startedAt: log.startedAt,
      completedAt: log.completedAt,
      failedAt: log.failedAt,
      createdAt: log.createdAt,
      updatedAt: log.updatedAt,
    };
  }
}
