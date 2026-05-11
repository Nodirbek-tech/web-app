// ─── Auth ─────────────────────────────────────────────────────────────────────

export interface AdminUser {
  id: string
  email: string
  fullName: string
  role: string
  isActive?: boolean
  lastLoginAt?: string | null
  createdAt?: string
  updatedAt?: string
}

export interface AdminLoginRequest {
  email: string
  password: string
}

export interface AdminLoginResponse {
  accessToken: string
  admin: AdminUser
}

// ─── Orders ───────────────────────────────────────────────────────────────────

export type AdminOrderStatus =
  | 'PENDING_PAYMENT'
  | 'PROCESSING'
  | 'PAID'
  | 'FULFILLING'
  | 'COMPLETED'
  | 'FAILED'
  | 'REFUND_REQUIRED'
  | 'CANCELLED'
  | 'REFUNDED'

export interface AdminOrderUser {
  id: string
  telegramId: string
  firstName?: string | null
  lastName?: string | null
  username?: string | null
}

export interface AdminOrderProduct {
  id: string
  type: string
  title: string
  priceUzs: number
}

export interface AdminOrderTransaction {
  id: string
  provider: string
  status: string
  amount?: number
  amountUzs?: number
  providerTransactionId?: string | null
  createdAt: string
  updatedAt: string
}

export interface AdminOrderFulfillment {
  id: string
  orderId: string
  type: string
  status: string
  attemptNumber: number
  maxAttempts: number
  errorMessage?: string | null
  createdAt: string
  updatedAt: string
}

export interface AdminOrder {
  id: string
  orderNumber: string
  status: AdminOrderStatus
  totalAmountUzs: number
  currency: string
  createdAt: string
  updatedAt: string
  paidAt?: string | null
  fulfilledAt?: string | null
  failedReason?: string | null
  user: AdminOrderUser
  product: AdminOrderProduct
  transactions?: AdminOrderTransaction[]
  fulfillmentLogs?: AdminOrderFulfillment[]
}

// ─── Payments ─────────────────────────────────────────────────────────────────

export type AdminPaymentStatus =
  | 'PENDING'
  | 'INITIATED'
  | 'SUCCESS'
  | 'FAILED'
  | 'CANCELLED'
  | 'REFUNDED'
  | 'EXPIRED'

export type AdminPaymentProvider = 'MOCK' | 'PAYME' | 'CLICK'

export interface AdminPaymentOrder {
  orderNumber: string
  status: string
  totalAmountUzs: number
  currency: string
  user?: AdminOrderUser
}

export interface AdminPayment {
  id: string
  orderId: string
  provider: AdminPaymentProvider
  status: AdminPaymentStatus
  amount: number
  amountUzs?: number
  currency: string
  providerTransactionId?: string | null
  paymentSessionId?: string | null
  paymentUrl?: string | null
  providerPaymentId?: string | null
  providerRawStatus?: string | null
  metadata?: Record<string, unknown> | null
  retryCount?: number
  createdAt: string
  updatedAt: string
  order?: AdminPaymentOrder
}

export interface AdminWebhookLog {
  id: string
  transactionId?: string
  orderId?: string
  provider: string
  event?: string
  payload?: Record<string, unknown>
  response?: Record<string, unknown>
  error?: string | null
  processed?: boolean
  ipAddress?: string | null
  receivedAt?: string
  createdAt: string
}

export interface AdminPaymentDetail {
  transaction?: AdminPayment
  payment?: AdminPayment
  webhookLogs?: AdminWebhookLog[]
}

// ─── Fulfillments ─────────────────────────────────────────────────────────────

export type AdminFulfillmentStatus =
  | 'PENDING'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED'
  | 'MAX_RETRIES_EXCEEDED'

export type AdminFulfillmentType = 'TELEGRAM_STARS' | 'TELEGRAM_PREMIUM'

export interface AdminFulfillment {
  id: string
  orderId: string
  type: AdminFulfillmentType
  status: AdminFulfillmentStatus
  telegramUserId?: string | null
  quantity?: number | null
  premiumMonths?: number | null
  attemptNumber: number
  maxAttempts: number
  provider: string
  providerRequestId?: string | null
  providerResponseId?: string | null
  errorCode?: string | null
  errorMessage?: string | null
  startedAt?: string | null
  completedAt?: string | null
  failedAt?: string | null
  createdAt: string
  updatedAt: string
}

export interface AdminFulfillmentRetryResponse {
  message: string
  fulfillmentLog: AdminFulfillment
}

// ─── Delivery Attempts ────────────────────────────────────────────────────────

export type DeliveryAttemptStatus =
  | 'QUEUED'
  | 'VALIDATING_RECIPIENT'
  | 'READY_FOR_DELIVERY'
  | 'DELIVERING'
  | 'DELIVERY_PENDING_CONFIRMATION'
  | 'DELIVERED'
  | 'FAILED_RETRYABLE'
  | 'FAILED_FINAL'
  | 'RECONCILIATION_REQUIRED'
  | 'MANUAL_REVIEW_REQUIRED'
  | 'CANCELLED'

export interface AdminDeliveryAttempt {
  id: string
  orderId: string
  fulfillmentLogId?: string | null
  provider: string
  productType: string
  recipientTelegramId: string
  recipientUsername?: string | null
  quantity?: number | null
  premiumMonths?: number | null
  status: DeliveryAttemptStatus
  attemptNumber: number
  maxRetries: number
  idempotencyKey: string
  externalDeliveryId?: string | null
  providerStatus?: string | null
  errorCode?: string | null
  errorMessage?: string | null
  retryable: boolean
  startedAt?: string | null
  completedAt?: string | null
  nextRetryAt?: string | null
  durationMs?: number | null
  createdAt: string
  updatedAt: string
}

export interface AdminDeliveryEvent {
  id: string
  orderId: string
  deliveryAttemptId?: string | null
  type: string
  message: string
  metadata?: Record<string, unknown> | null
  actorType: string
  actorId?: string | null
  createdAt: string
  deliveryAttempt?: Pick<AdminDeliveryAttempt, 'id' | 'provider' | 'productType' | 'status'> | null
}

export interface AdminFulfillmentDiagnostics {
  order: {
    id: string
    orderNumber: string
    status: string
    failedReason?: string | null
    createdAt: string
    fulfilledAt?: string | null
  }
  fulfillmentLogs: AdminFulfillment[]
  deliveryAttempts: AdminDeliveryAttempt[]
  timeline: AdminDeliveryEvent[]
}

export interface AdminDeliveryHealth {
  providerMode: string
  realDeliveryEnabled: boolean
  starsProvider: string
  premiumProvider: string
  starsProviderHealth?: {
    healthy: boolean
    latencyMs?: number | null
    error?: string | null
    checkedAt: string
  } | null
  premiumProviderHealth?: {
    healthy: boolean
    latencyMs?: number | null
    error?: string | null
    checkedAt: string
  } | null
  starsCapabilities?: {
    canDeliver: boolean
    maxPerDelivery?: number | null
    rateLimitPerMinute: number
  } | null
  premiumCapabilities?: {
    canDeliver: boolean
    supportedMonths?: number[]
    rateLimitPerMinute: number
  } | null
  rateLimitStatus?: {
    starsProvider?: { count: number; limit: number; windowRemainingMs: number } | null
    premiumProvider?: { count: number; limit: number; windowRemainingMs: number } | null
  } | null
  checkedAt: string
}

// ─── Telegram ─────────────────────────────────────────────────────────────────

export interface AdminTelegramBalance {
  provider: string
  balanceKnown: boolean
  availableStars?: number | null
  reservedStars?: number | null
  lowBalance: boolean
  message?: string
  threshold?: number
  checkedAt: string
}

export interface AdminTelegramProviderStatus {
  providerMode: string
  providerName: string
  botConfigured: boolean
  apiBaseUrl: string
  realDeliveryEnabled: boolean
  starsDeliveryEnabled: boolean
  premiumDeliveryEnabled: boolean
  balanceKnown: boolean
  timestamp: string
}

export interface AdminTelegramHealth {
  status: 'HEALTHY' | 'DEGRADED' | 'UNHEALTHY'
  providerMode: string
  providerName: string
  botConfigured: boolean
  apiReachable: boolean
  botUsername?: string | null
  errors?: string[]
  checkedAt: string
}

// ─── Payment Providers ────────────────────────────────────────────────────────

export interface AdminProviderStatusItem {
  provider: string
  mode?: string
  configured: boolean
  testMode?: boolean
  features?: string[]
}

export interface AdminProvidersStatus {
  activeMode: string
  providers: AdminProviderStatusItem[]
  timestamp: string
}

export interface AdminProviderHealthItem {
  provider: string
  healthy: boolean
  latencyMs?: number
  error?: string
  checkedAt: string
}

export interface AdminProvidersHealth {
  activeMode: string
  providers: AdminProviderHealthItem[]
  allHealthy: boolean
  checkedAt: string
}

// ─── Pagination ───────────────────────────────────────────────────────────────

export interface PaginationMeta {
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface PaginatedResponse<T> {
  data: T[]
  meta: PaginationMeta
}

// ─── Errors ───────────────────────────────────────────────────────────────────

export interface ApiError {
  message: string
  statusCode?: number
  error?: string
}

// ─── Query Params ─────────────────────────────────────────────────────────────

export interface AdminOrdersQuery {
  page?: number
  limit?: number
  status?: string
  search?: string
}

export interface AdminPaymentsQuery {
  page?: number
  limit?: number
  status?: string
  provider?: string
  orderNumber?: string
  fromDate?: string
  toDate?: string
}

export interface AdminFulfillmentsQuery {
  page?: number
  limit?: number
  status?: string
  type?: string
  orderId?: string
}
