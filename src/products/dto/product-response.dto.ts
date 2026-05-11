import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ProductType } from '@prisma/client';

export class ProductResponseDto {
  @ApiProperty({ example: 'clxxxxxxxxxxxxxxxx' })
  id: string;

  @ApiProperty({ enum: ProductType, example: ProductType.TELEGRAM_STARS })
  type: ProductType;

  @ApiProperty({ example: '100 Telegram Stars' })
  name: string;

  @ApiPropertyOptional({ example: 'Buy 100 Telegram Stars instantly', nullable: true })
  description: string | null;

  @ApiPropertyOptional({ example: 100, nullable: true })
  starsAmount: number | null;

  @ApiPropertyOptional({ example: null, nullable: true })
  premiumMonths: number | null;

  @ApiProperty({ example: 25999 })
  priceUzs: number;

  @ApiProperty({ example: 'UZS' })
  currency: string;

  @ApiProperty({ example: true })
  isActive: boolean;

  @ApiProperty({ example: 2 })
  sortOrder: number;

  static fromProduct(product: {
    id: string;
    type: ProductType;
    title: string;
    description: string | null;
    amount: number | null;
    durationMonths: number | null;
    priceUzs: number;
    currency: string;
    isActive: boolean;
    sortOrder: number;
  }): ProductResponseDto {
    const dto = new ProductResponseDto();
    dto.id = product.id;
    dto.type = product.type;
    dto.name = product.title;
    dto.description = product.description ?? null;
    dto.starsAmount = product.amount ?? null;
    dto.premiumMonths = product.durationMonths ?? null;
    dto.priceUzs = product.priceUzs;
    dto.currency = product.currency ?? 'UZS';
    dto.isActive = product.isActive;
    dto.sortOrder = product.sortOrder;
    return dto;
  }
}
