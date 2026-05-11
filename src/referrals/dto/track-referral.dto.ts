import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';

export class TrackReferralDto {
  @ApiProperty({ example: '123456789', description: 'Telegram user ID' })
  @IsString()
  telegramId: string;

  @ApiProperty({ example: 'ref_SPX7A9Q2', description: 'start_param from Telegram WebApp' })
  @IsString()
  @MinLength(4)
  startParam: string;
}
