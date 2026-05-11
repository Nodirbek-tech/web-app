import { ApiProperty } from '@nestjs/swagger';
import { OrderStatus, ProductType } from '@prisma/client';

export class OrderStatusResponseDto {
  @ApiProperty({ example: 'SP-20260509-000001' })
  orderNumber: string;

  @ApiProperty({ enum: OrderStatus, example: OrderStatus.PENDING_PAYMENT })
  status: OrderStatus;

  @ApiProperty({ example: '100 Telegram Stars' })
  productName: string;

  @ApiProperty({ enum: ProductType, example: ProductType.TELEGRAM_STARS })
  productType: string;

  @ApiProperty({ example: 1 })
  quantity: number;

  @ApiProperty({ example: 25999 })
  totalAmountUzs: number;

  @ApiProperty({ example: 'UZS' })
  currency: string;

  @ApiProperty({ example: '2026-05-09T10:00:00.000Z' })
  createdAt: Date;

  @ApiProperty({ example: '2026-05-09T10:05:00.000Z' })
  updatedAt: Date;
}
