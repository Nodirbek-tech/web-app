import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsString, Min } from 'class-validator';

export class SendStarsRequestDto {
  @ApiProperty({ example: '123456789' })
  @IsString()
  telegramId: string;

  @ApiProperty({ example: 50, minimum: 1 })
  @IsInt()
  @Min(1)
  amount: number;

  @ApiProperty({ example: 'SP-20260510-000001' })
  @IsString()
  orderNumber: string;

  @ApiProperty()
  @IsString()
  idempotencyKey: string;
}
