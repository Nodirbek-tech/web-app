import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { ClickWebhookDto } from './click.dto';
import { CLICK_ACTIONS } from './click.types';

@Injectable()
export class ClickSignatureService {
  constructor(private readonly config: ConfigService) {}

  validateSignature(dto: ClickWebhookDto): boolean {
    const secretKey = this.config.get<string>('payment.click.secretKey', '');
    const expected = this.buildSignString(dto, secretKey);
    return expected === dto.sign_string;
  }

  buildSignString(dto: ClickWebhookDto, secretKey: string): string {
    let raw: string;
    if (dto.action === CLICK_ACTIONS.PREPARE) {
      raw = `${dto.click_trans_id}${dto.service_id}${secretKey}${dto.merchant_trans_id}${dto.amount}${dto.action}${dto.sign_time}`;
    } else {
      raw = `${dto.click_trans_id}${dto.service_id}${secretKey}${dto.merchant_trans_id}${dto.merchant_prepare_id ?? ''}${dto.amount}${dto.action}${dto.sign_time}`;
    }
    return crypto.createHash('md5').update(raw).digest('hex');
  }

  getServiceId(): number {
    return this.config.get<number>('payment.click.serviceId', 0);
  }

  getMerchantId(): number {
    return this.config.get<number>('payment.click.merchantId', 0);
  }

  getCheckoutUrl(orderNumber: string, amountUzs: number): string {
    const serviceId = this.getServiceId();
    const merchantId = this.getMerchantId();
    const base = this.config.get<string>('payment.click.checkoutBaseUrl', 'https://my.click.uz/services/pay');
    return `${base}?service_id=${serviceId}&merchant_id=${merchantId}&amount=${amountUzs}&transaction_param=${encodeURIComponent(orderNumber)}`;
  }
}
