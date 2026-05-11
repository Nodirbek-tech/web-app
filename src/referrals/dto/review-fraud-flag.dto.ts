import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';

export class ReviewFraudFlagDto {
  @ApiProperty({ enum: ['REVIEWED', 'DISMISSED', 'CONFIRMED'], example: 'DISMISSED' })
  @IsEnum(['REVIEWED', 'DISMISSED', 'CONFIRMED'])
  status: 'REVIEWED' | 'DISMISSED' | 'CONFIRMED';
}
