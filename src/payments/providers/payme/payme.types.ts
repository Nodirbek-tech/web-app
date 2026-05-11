export interface PaymeRpcRequest {
  method: string;
  params: Record<string, unknown>;
  id: number | string;
}

export interface PaymeRpcResponse {
  result?: Record<string, unknown>;
  error?: PaymeRpcError;
  id: number | string;
}

export interface PaymeRpcError {
  code: number;
  message: Record<string, string>;
  data?: string | null;
}

export interface PaymeAccount {
  order_id: string;
  [key: string]: unknown;
}

export interface PaymeCheckPerformParams {
  amount: number;
  account: PaymeAccount;
}

export interface PaymeCreateTransactionParams {
  id: string;
  time: number;
  amount: number;
  account: PaymeAccount;
}

export interface PaymePerformTransactionParams {
  id: string;
}

export interface PaymeCancelTransactionParams {
  id: string;
  reason: number;
}

export interface PaymeCheckTransactionParams {
  id: string;
}

export interface PaymeGetStatementParams {
  from: number;
  to: number;
}

export const PAYME_ERROR_CODES = {
  INVALID_JSON_RPC: -32700,
  METHOD_NOT_FOUND: -32601,
  INVALID_PARAMS: -32600,
  SERVER_ERROR: -32400,
  INTERNAL_SYSTEM_ERROR: -32300,
  INSUFFICIENT_PRIVILEGE: -32504,
  ORDER_NOT_FOUND: -31099,
  ORDER_NOT_AVAILABLE: -31050,
  AMOUNT_MISMATCH: -31001,
  TRANSACTION_NOT_FOUND: -31003,
  TRANSACTION_NOT_ALLOWED: -31008,
  TRANSACTION_ALREADY_EXISTS: -31009,
  CANNOT_PERFORM: -31051,
  CANNOT_CANCEL: -31007,
} as const;

export const PAYME_TRANSACTION_STATE = {
  PENDING: 1,
  COMPLETED: 2,
  CANCELLED_BEFORE_PERFORM: -1,
  CANCELLED_AFTER_PERFORM: -2,
} as const;

export const PAYME_CANCEL_REASONS = {
  1: 'Receipts on taxes',
  2: 'Wrong amount',
  3: 'Error in payment details',
  4: 'Buyer cancelled',
  5: 'Could not make delivery',
  10: 'Merchant rejected',
} as const;
