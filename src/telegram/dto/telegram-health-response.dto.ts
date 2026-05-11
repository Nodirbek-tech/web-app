import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TelegramProviderHealthStatus } from '../enums/telegram-provider-health-status.enum';
import { TelegramProviderMode } from '../enums/telegram-provider-mode.enum';

export class TelegramHealthResponseDto {
  @ApiProperty({ enum: TelegramProviderHealthStatus })
  status: TelegramProviderHealthStatus;

  @ApiProperty({ enum: TelegramProviderMode })
  providerMode: TelegramProviderMode;

  @ApiProperty()
  providerName: string;

  @ApiProperty()
  botConfigured: boolean;

  @ApiProperty()
  apiReachable: boolean;

  @ApiPropertyOptional()
  botUsername?: string | null;

  @ApiPropertyOptional({ type: [String] })
  errors?: string[];

  @ApiProperty()
  checkedAt: Date;
}
