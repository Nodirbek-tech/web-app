import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class CreateOrderDto {
  @ApiProperty({ example: '123456789', description: 'Telegram user ID' })
  @IsString()
  telegramId: string;

  @ApiPropertyOptional({ example: 'Nodir' })
  @IsOptional()
  @IsString()
  firstName?: string;

  @ApiPropertyOptional({ example: 'Valiyev' })
  @IsOptional()
  @IsString()
  lastName?: string;

  @ApiPropertyOptional({ example: 'nodir_v' })
  @IsOptional()
  @IsString()
  username?: string;

  @ApiProperty({ example: 'clxxxxxxxxxxxxxxxx', description: 'Product ID (cuid)' })
  @IsString()
  productId: string;

  @ApiProperty({ example: 1, minimum: 1, maximum: 100 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  quantity: number;

  @ApiPropertyOptional({
    example: 'order-idempotency-key-abc123',
    description: 'Optional idempotency key to prevent duplicate orders',
  })
  @IsOptional()
  @IsString()
  idempotencyKey?: string;
}
