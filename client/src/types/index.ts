export type ProductType = 'TELEGRAM_STARS' | 'TELEGRAM_PREMIUM'

export interface Product {
  id: string
  type: ProductType
  name: string
  description: string | null
  starsAmount: number | null
  premiumMonths: number | null
  priceUzs: number
  currency: string
  isActive: boolean
  sortOrder: number
}

export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'PROCESSING'
  | 'PAID'
  | 'FULFILLING'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED'
  | 'REFUNDED'

export type TransactionStatus =
  | 'PENDING'
  | 'INITIATED'
  | 'SUCCESS'
  | 'FAILED'
  | 'CANCELLED'
  | 'REFUNDED'
  | 'EXPIRED'

export type PaymentProvider = 'MOCK' | 'PAYME' | 'CLICK'

export interface OrderProduct {
  id: string
  type: ProductType
  name: string
  priceUzs: number
}

export interface Order {
  id: string
  orderNumber: string
  status: OrderStatus
  product: OrderProduct
  quantity: number
  totalAmountUzs: number
  currency: string
  createdAt: string
}

export interface OrderDetails {
  orderNumber: string
  status: OrderStatus
  productName: string
  productType: ProductType
  quantity: number
  totalAmountUzs: number
  currency: string
  createdAt: string
  updatedAt: string
}

export interface PaymentSession {
  orderNumber: string
  provider: string
  paymentSessionId: string
  providerTransactionId: string
  amountUzs: number
  currency: string
  status: TransactionStatus
  paymentUrl: string
}

export interface PaymentStatus {
  orderNumber: string
  orderStatus: OrderStatus
  paymentStatus: TransactionStatus | null
  provider: string | null
  amountUzs: number | null
  currency: string
}

export interface TelegramUser {
  id: number
  first_name: string
  last_name?: string
  username?: string
  photo_url?: string
  language_code?: string
}

export interface CreateOrderRequest {
  telegramId: string
  firstName?: string
  lastName?: string
  username?: string
  productId: string
  quantity: number
  idempotencyKey?: string
}

export interface CreatePaymentSessionRequest {
  orderNumber: string
  provider: PaymentProvider
}
