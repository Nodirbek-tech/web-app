import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { OrderStatus, TransactionStatus } from '@prisma/client';

export class PaymentSessionResponseDto {
  @ApiProperty({ example: 'SP-20260509-000001' })
  orderNumber: string;

  @ApiProperty({ example: 'MOCK' })
  provider: string;

  @ApiProperty({ example: 'mock_sess_1746793301_ab12cd' })
  paymentSessionId: string;

  @ApiProperty({ example: 'mock_txn_1746793301_ab12cd' })
  providerTransactionId: string;

  @ApiProperty({ example: 25999 })
  amountUzs: number;

  @ApiProperty({ example: 'UZS' })
  currency: string;

  @ApiProperty({ enum: TransactionStatus, example: TransactionStatus.PENDING })
  status: TransactionStatus;

  @ApiProperty({ example: 'http://localhost:4000/mock-payment/mock_txn_xxx' })
  paymentUrl: string;
}

export class PaymentStatusResponseDto {
  @ApiProperty({ example: 'SP-20260509-000001' })
  orderNumber: string;

  @ApiProperty({ enum: OrderStatus, example: OrderStatus.PENDING_PAYMENT })
  orderStatus: OrderStatus;

  @ApiPropertyOptional({ enum: TransactionStatus, nullable: true })
  paymentStatus: TransactionStatus | null;

  @ApiPropertyOptional({ example: 'MOCK', nullable: true })
  provider: string | null;

  @ApiPropertyOptional({ example: 25999, nullable: true })
  amountUzs: number | null;

  @ApiProperty({ example: 'UZS' })
  currency: string;
}
