import { Inject, Injectable } from '@nestjs/common';
import { TelegramBalanceResponseDto } from '../dto/telegram-balance-response.dto';
import { ITelegramProvider, TELEGRAM_PROVIDER } from '../telegram-provider.interface';

@Injectable()
export class TelegramBalanceService {
  constructor(
    @Inject(TELEGRAM_PROVIDER) private readonly provider: ITelegramProvider,
  ) {}

  getBalance(): Promise<TelegramBalanceResponseDto> {
    return this.provider.getBalance();
  }
}
