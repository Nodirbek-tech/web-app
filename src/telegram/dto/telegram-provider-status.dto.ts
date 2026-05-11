import { ApiProperty } from '@nestjs/swagger';
import { TelegramProviderMode } from '../enums/telegram-provider-mode.enum';

export class TelegramProviderStatusDto {
  @ApiProperty({ enum: TelegramProviderMode })
  providerMode: TelegramProviderMode;

  @ApiProperty()
  providerName: string;

  @ApiProperty()
  botConfigured: boolean;

  @ApiProperty()
  apiBaseUrl: string;

  @ApiProperty({ description: 'Real Stars/Premium delivery is disabled in Phase 5' })
  realDeliveryEnabled: boolean;

  @ApiProperty()
  starsDeliveryEnabled: boolean;

  @ApiProperty()
  premiumDeliveryEnabled: boolean;

  @ApiProperty()
  balanceKnown: boolean;

  @ApiProperty()
  timestamp: Date;
}
