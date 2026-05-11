import { ApiProperty } from '@nestjs/swagger';
import { OrderStatus, ProductType } from '@prisma/client';

export class OrderProductSummaryDto {
  @ApiProperty({ example: 'clxxxxxxxxxxxxxxxx' })
  id: string;

  @ApiProperty({ enum: ProductType })
  type: ProductType;

  @ApiProperty({ example: '100 Telegram Stars' })
  name: string;

  @ApiProperty({ example: 25999 })
  priceUzs: number;
}

export class OrderResponseDto {
  @ApiProperty({ example: 'clxxxxxxxxxxxxxxxx' })
  id: string;

  @ApiProperty({ example: 'SP-20260509-000001' })
  orderNumber: string;

  @ApiProperty({ enum: OrderStatus, example: OrderStatus.PENDING_PAYMENT })
  status: OrderStatus;

  @ApiProperty({ type: () => OrderProductSummaryDto })
  product: OrderProductSummaryDto;

  @ApiProperty({ example: 1 })
  quantity: number;

  @ApiProperty({ example: 25999 })
  totalAmountUzs: number;

  @ApiProperty({ example: 'UZS' })
  currency: string;

  @ApiProperty({ example: '2026-05-09T10:00:00.000Z' })
  createdAt: Date;
}
