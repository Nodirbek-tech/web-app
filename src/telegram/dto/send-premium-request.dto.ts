import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsString, Max, Min } from 'class-validator';

export class SendPremiumRequestDto {
  @ApiProperty({ example: '123456789' })
  @IsString()
  telegramId: string;

  @ApiProperty({ example: 3, minimum: 1, maximum: 24 })
  @IsInt()
  @Min(1)
  @Max(24)
  durationMonths: number;

  @ApiProperty({ example: 'SP-20260510-000001' })
  @IsString()
  orderNumber: string;

  @ApiProperty()
  @IsString()
  idempotencyKey: string;
}
