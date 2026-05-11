import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsString } from 'class-validator';
import { PaymentProvider } from '@prisma/client';

export class CreatePaymentSessionDto {
  @ApiProperty({ example: 'SP-20260509-000001', description: 'Existing order number' })
  @IsString()
  orderNumber: string;

  @ApiProperty({
    enum: PaymentProvider,
    example: PaymentProvider.MOCK,
    description: 'Payment provider to use',
  })
  @IsEnum(PaymentProvider)
  provider: PaymentProvider;
}
