import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsString, Min } from 'class-validator';

export enum MockWebhookStatus {
  SUCCESS = 'SUCCESS',
  FAILED = 'FAILED',
}

export class MockWebhookDto {
  @ApiProperty({ example: 'mock_txn_1746793301_ab12cd' })
  @IsString()
  providerTransactionId: string;

  @ApiProperty({ enum: MockWebhookStatus, example: MockWebhookStatus.SUCCESS })
  @IsEnum(MockWebhookStatus)
  status: MockWebhookStatus;

  @ApiProperty({ example: 25999, description: 'Amount in UZS (must match order amount)' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  amountUzs: number;

  @ApiProperty({
    example: 'mock_valid_signature',
    description: 'Use "mock_valid_signature" to pass verification',
  })
  @IsString()
  signature: string;
}
