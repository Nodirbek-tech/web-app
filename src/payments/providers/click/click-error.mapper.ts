import { Injectable } from '@nestjs/common';
import { ClickWebhookResponse } from './click.types';
import { CLICK_ERROR_CODES, CLICK_ERROR_NOTES } from './click.types';

@Injectable()
export class ClickErrorMapper {
  success(clickTransId: number, merchantTransId: string, extra?: Partial<ClickWebhookResponse>): ClickWebhookResponse {
    return {
      click_trans_id: clickTransId,
      merchant_trans_id: merchantTransId,
      error: CLICK_ERROR_CODES.SUCCESS,
      error_note: CLICK_ERROR_NOTES[0],
      ...extra,
    };
  }

  error(clickTransId: number, merchantTransId: string, code: number, extra?: Partial<ClickWebhookResponse>): ClickWebhookResponse {
    return {
      click_trans_id: clickTransId,
      merchant_trans_id: merchantTransId,
      error: code,
      error_note: CLICK_ERROR_NOTES[code] ?? 'Unknown error',
      ...extra,
    };
  }

  signCheckFailed(clickTransId: number, merchantTransId: string): ClickWebhookResponse {
    return this.error(clickTransId, merchantTransId, CLICK_ERROR_CODES.SIGN_CHECK_FAILED);
  }

  incorrectAmount(clickTransId: number, merchantTransId: string): ClickWebhookResponse {
    return this.error(clickTransId, merchantTransId, CLICK_ERROR_CODES.INCORRECT_AMOUNT);
  }

  alreadyPaid(clickTransId: number, merchantTransId: string): ClickWebhookResponse {
    return this.error(clickTransId, merchantTransId, CLICK_ERROR_CODES.ALREADY_PAID);
  }

  transactionNotFound(clickTransId: number, merchantTransId: string): ClickWebhookResponse {
    return this.error(clickTransId, merchantTransId, CLICK_ERROR_CODES.TRANSACTION_NOT_FOUND);
  }

  transactionCancelled(clickTransId: number, merchantTransId: string): ClickWebhookResponse {
    return this.error(clickTransId, merchantTransId, CLICK_ERROR_CODES.TRANSACTION_CANCELLED);
  }

  errorInRequest(clickTransId: number, merchantTransId: string): ClickWebhookResponse {
    return this.error(clickTransId, merchantTransId, CLICK_ERROR_CODES.ERROR_IN_REQUEST);
  }

  userNotFound(clickTransId: number, merchantTransId: string): ClickWebhookResponse {
    return this.error(clickTransId, merchantTransId, CLICK_ERROR_CODES.USER_NOT_FOUND);
  }
}
