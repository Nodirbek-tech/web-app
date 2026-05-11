import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class TelegramApiResponseDto<T = unknown> {
  @ApiProperty()
  ok: boolean;

  @ApiPropertyOptional()
  result?: T;

  @ApiPropertyOptional()
  description?: string;

  @ApiPropertyOptional()
  error_code?: number;

  @ApiPropertyOptional()
  parameters?: {
    retry_after?: number;
    migrate_to_chat_id?: number;
  };
}
