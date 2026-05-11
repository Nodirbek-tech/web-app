import { Injectable } from '@nestjs/common';
import { PaymeRpcError, PAYME_ERROR_CODES } from './payme.types';

@Injectable()
export class PaymeErrorMapper {
  insufficientPrivilege(): PaymeRpcError {
    return {
      code: PAYME_ERROR_CODES.INSUFFICIENT_PRIVILEGE,
      message: { ru: 'Недостаточно прав', en: 'Insufficient privilege', uz: 'Huquq yetarli emas' },
      data: 'auth',
    };
  }

  orderNotFound(orderNumber?: string): PaymeRpcError {
    return {
      code: PAYME_ERROR_CODES.ORDER_NOT_FOUND,
      message: { ru: 'Заказ не найден', en: 'Order not found', uz: 'Buyurtma topilmadi' },
      data: orderNumber ?? null,
    };
  }

  amountMismatch(): PaymeRpcError {
    return {
      code: PAYME_ERROR_CODES.AMOUNT_MISMATCH,
      message: { ru: 'Неверная сумма', en: 'Incorrect amount', uz: 'Noto\'g\'ri summa' },
      data: 'amount',
    };
  }

  orderNotAvailable(): PaymeRpcError {
    return {
      code: PAYME_ERROR_CODES.ORDER_NOT_AVAILABLE,
      message: { ru: 'Заказ недоступен для оплаты', en: 'Order not available for payment', uz: 'Buyurtma to\'lov uchun mavjud emas' },
      data: null,
    };
  }

  transactionNotFound(paymeId?: string): PaymeRpcError {
    return {
      code: PAYME_ERROR_CODES.TRANSACTION_NOT_FOUND,
      message: { ru: 'Транзакция не найдена', en: 'Transaction not found', uz: 'Tranzaksiya topilmadi' },
      data: paymeId ?? null,
    };
  }

  cannotPerform(): PaymeRpcError {
    return {
      code: PAYME_ERROR_CODES.CANNOT_PERFORM,
      message: { ru: 'Невозможно выполнить операцию', en: 'Cannot perform this operation', uz: 'Amalni bajarib bo\'lmaydi' },
      data: null,
    };
  }

  cannotCancel(): PaymeRpcError {
    return {
      code: PAYME_ERROR_CODES.CANNOT_CANCEL,
      message: { ru: 'Невозможно отменить транзакцию', en: 'Cannot cancel this transaction', uz: 'Tranzaksiyani bekor qilib bo\'lmaydi' },
      data: null,
    };
  }

  serverError(detail?: string): PaymeRpcError {
    return {
      code: PAYME_ERROR_CODES.SERVER_ERROR,
      message: { ru: 'Внутренняя ошибка сервера', en: 'Internal server error', uz: 'Ichki server xatosi' },
      data: detail ?? null,
    };
  }
}
