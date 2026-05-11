import { Inject, Injectable } from '@nestjs/common';
import { TelegramHealthResponseDto } from '../dto/telegram-health-response.dto';
import { ITelegramProvider, TELEGRAM_PROVIDER } from '../telegram-provider.interface';

@Injectable()
export class TelegramHealthService {
  constructor(
    @Inject(TELEGRAM_PROVIDER) private readonly provider: ITelegramProvider,
  ) {}

  check(): Promise<TelegramHealthResponseDto> {
    return this.provider.healthCheck();
  }
}
