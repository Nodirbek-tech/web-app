import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class TelegramBalanceResponseDto {
  @ApiProperty()
  provider: string;

  @ApiProperty({ description: 'Whether the balance is known/available' })
  balanceKnown: boolean;

  @ApiPropertyOptional({ nullable: true })
  availableStars: number | null;

  @ApiPropertyOptional({ nullable: true })
  reservedStars: number | null;

  @ApiProperty()
  lowBalance: boolean;

  @ApiPropertyOptional()
  message?: string;

  @ApiPropertyOptional()
  threshold?: number;

  @ApiProperty()
  checkedAt: Date;
}
