import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class PaymeSignatureService {
  constructor(private readonly config: ConfigService) {}

  validateBasicAuth(authHeader: string | undefined): boolean {
    if (!authHeader) return false;

    const prefix = 'Basic ';
    if (!authHeader.startsWith(prefix)) return false;

    const encoded = authHeader.slice(prefix.length);
    let decoded: string;
    try {
      decoded = Buffer.from(encoded, 'base64').toString('utf8');
    } catch {
      return false;
    }

    // Format: "Paycom:{SECRET_KEY}"
    const [login, password] = decoded.split(':');
    if (login !== 'Paycom' || !password) return false;

    const testMode = this.config.get<boolean>('payment.payme.testMode', false);
    const expectedKey = testMode
      ? this.config.get<string>('payment.payme.testSecretKey', '')
      : this.config.get<string>('payment.payme.secretKey', '');

    return password === expectedKey;
  }

  getMerchantId(): string {
    return this.config.get<string>('payment.payme.merchantId', '');
  }

  getCheckoutUrl(orderNumber: string, amountTiyin: number): string {
    const merchantId = this.getMerchantId();
    const base = this.config.get<string>('payment.payme.checkoutBaseUrl', 'https://checkout.paycom.uz');
    const params = `amount=${amountTiyin}&account[order_id]=${encodeURIComponent(orderNumber)}`;
    return `${base}/${merchantId}?${params}`;
  }
}
