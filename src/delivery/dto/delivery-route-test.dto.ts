import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsPositive, IsString } from 'class-validator';

export class DeliveryRouteTestDto {
  @ApiProperty({ example: 100, description: 'Quantity of stars or premium months to route' })
  @IsInt()
  @IsPositive()
  quantity: number;

  @ApiProperty({ example: 'TELEGRAM_STARS', description: 'Product type (e.g. TELEGRAM_STARS, TELEGRAM_PREMIUM)' })
  @IsString()
  productType: string;

  @ApiPropertyOptional({ description: 'Optional order ID for routing context (does not mutate anything)' })
  @IsOptional()
  @IsString()
  orderId?: string;

  @ApiPropertyOptional({ description: 'Preferred inventory account ID to try first' })
  @IsOptional()
  @IsString()
  preferredInventoryAccountId?: string;

  @ApiPropertyOptional({ description: 'Preferred delivery provider account ID to try first' })
  @IsOptional()
  @IsString()
  preferredProviderAccountId?: string;
}
