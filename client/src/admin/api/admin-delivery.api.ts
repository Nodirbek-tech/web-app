import { adminHttpClient } from './admin-http-client'

// ─── Enums / Union Types ───────────────────────────────────────────────────────

export type DeliveryProviderType = 'MOCK' | 'TELEGRAM_REAL'
export type DeliveryProviderAccountType = 'MOCK' | 'TELEGRAM_REAL'
export type DeliveryProviderAccountStatus = 'ACTIVE' | 'DISABLED' | 'COOLDOWN' | 'ERROR' | 'MAINTENANCE'
export type DeliveryProviderSessionStatus =
  | 'NOT_CONFIGURED'
  | 'CONFIGURED'
  | 'CONNECTED'
  | 'DISCONNECTED'
  | 'EXPIRED'
  | 'ERROR'
export type ProviderHealthStatus = 'HEALTHY' | 'WARNING' | 'CRITICAL' | 'UNKNOWN' | 'DISABLED'
export type DeliveryConfirmationStatus = 'PENDING' | 'CONFIRMED' | 'FAILED' | 'PARTIAL' | 'UNKNOWN' | 'EXPIRED'
export type DeliveryReconciliationStatus = 'NOT_REQUIRED' | 'PENDING' | 'RECONCILED' | 'MISMATCH' | 'FAILED'
export type DeliverySafetyStatus = 'HEALTHY' | 'WARNING' | 'COOLDOWN' | 'CIRCUIT_OPEN' | 'BLOCKED'
export type RouteStatus = 'READY' | 'WARNING' | 'BLOCKED' | 'NO_ROUTE'

// ─── Provider Types ────────────────────────────────────────────────────────────

export interface DeliveryProviderCapabilities {
  supportsStars: boolean
  supportsPremium: boolean
  maxStarsPerDelivery: number | null
  supportedPremiumMonths: number[]
  supportsValidation: boolean
  rateLimitPerMinute?: number
}

export interface DeliveryProviderHealth {
  status: ProviderHealthStatus
  checkedAt: string
  latencyMs?: number
  message?: string
}

export interface DeliveryProvider {
  type: DeliveryProviderType
  name: string
  version: string
  enabled: boolean
  description?: string
  isDefault: boolean
  capabilities: DeliveryProviderCapabilities
  health: DeliveryProviderHealth
}

// ─── Account Types ─────────────────────────────────────────────────────────────

export interface DeliveryProviderAccount {
  id: string
  providerType: DeliveryProviderAccountType
  displayName: string
  status: DeliveryProviderAccountStatus
  sessionStatus: DeliveryProviderSessionStatus
  priority: number
  isDefault: boolean
  supportsStars: boolean
  supportsPremium: boolean
  lastHealthCheckAt: string | null
  lastErrorCode: string | null
  lastErrorMessage: string | null
  cooldownUntil: string | null
  metadata: Record<string, unknown> | null
  createdAt: string
  updatedAt: string
  inventoryAccountId: string | null
  inventoryAccount: {
    id: string
    name: string
    status: string
    providerType: string
    availableStars: number
    reservedStars: number
    deliveredStars: number
    priority: number
    createdAt: string
    updatedAt: string
  } | null
  health: ProviderHealthStatus
}

export interface DeliveryAccountsResponse {
  items: DeliveryProviderAccount[]
  total: number
  page: number
  limit: number
  pages: number
}

export interface DeliveryAccountSession {
  id: string
  providerType: string
  displayName: string
  status: string
  sessionStatus: string
  health: ProviderHealthStatus
  lastHealthCheckAt: string | null
  lastErrorCode: string | null
  lastErrorMessage: string | null
  cooldownActive: boolean
  cooldownUntil: string | null
  phase: string
  message: string
  capabilities: {
    realSessionSupported: boolean
    realDeliverySupported: boolean
    configuredManually: boolean
  }
}

// ─── Routing Types ─────────────────────────────────────────────────────────────

export interface DeliveryRoutingSummary {
  totalInventoryAccounts: number
  totalProviderAccounts: number
  activeProviderAccounts: number
  blockedProviderAccounts: number
  mockProviderAccounts: number
  telegramRealProviderAccounts: number
  routableAccountsCount: number
  warnings: string[]
}

export interface RoutingProviderView {
  providerAccount: {
    id: string
    providerType: string
    displayName: string
    status: string
    sessionStatus: string
    priority: number
    supportsStars: boolean
    supportsPremium: boolean
    cooldownUntil: string | null
  }
  inventoryAccount: {
    id: string
    name: string
    status: string
    availableStars: number
    reservedStars: number
  } | null
  deliveryProvider: {
    type: string
    health: string
    capabilities: DeliveryProviderCapabilities
    registered: boolean
  }
}

export interface DeliveryRoutePlan {
  success: boolean
  orderId?: string
  productType?: string
  quantity: number
  inventoryAccount?: {
    id: string
    providerName?: string
    availableStars: number
    reservedStars: number
    deliveredStars: number
  }
  providerAccount?: {
    id: string
    providerType: string
    displayName: string
    status: string
    sessionStatus: string
    priority: number
  }
  deliveryProvider?: {
    type: string
    health: string
    capabilities: DeliveryProviderCapabilities
  }
  routeStatus: RouteStatus
  reason: string
  warnings: string[]
  exclusions?: Array<{
    providerAccountId?: string
    accountId?: string
    reason: string
  }>
}

export interface TestRoutePayload {
  quantity: number
  productType?: string
  preferredInventoryAccountId?: string
  preferredProviderAccountId?: string
}

// ─── Confirmation Types ────────────────────────────────────────────────────────

export interface DeliveryConfirmation {
  id: string
  orderId: string
  fulfillmentLogId: string | null
  providerAccountId: string | null
  providerType: DeliveryProviderAccountType
  status: DeliveryConfirmationStatus
  reconciliationStatus: DeliveryReconciliationStatus
  providerReferenceId: string | null
  externalDeliveryId: string | null
  quantity: number
  productType: string
  retryable: boolean
  providerResponse: Record<string, unknown> | null
  normalizedResponse: Record<string, unknown> | null
  reconciliationNotes: string | null
  confirmedAt: string | null
  reconciledAt: string | null
  createdAt: string
  updatedAt: string
  order: {
    id: string
    orderNumber: string
    status: string
  }
  providerAccount: {
    id: string
    displayName: string
    providerType: string
  } | null
}

export interface ConfirmationsResponse {
  items: DeliveryConfirmation[]
  total: number
  page: number
  limit: number
  totalPages: number
}

export interface ConfirmationsSummary {
  countsByStatus: Record<DeliveryConfirmationStatus, number>
  countsByReconciliationStatus: Record<DeliveryReconciliationStatus, number>
  pendingConfirmations: number
  mismatches: number
  failedConfirmations: number
  latestConfirmations: Array<{
    id: string
    orderId: string
    providerType: string
    status: DeliveryConfirmationStatus
    reconciliationStatus: DeliveryReconciliationStatus
    createdAt: string
  }>
}

// ─── Safety Types ──────────────────────────────────────────────────────────────

export interface DeliverySafetyState {
  id: string
  providerAccountId: string
  safetyStatus: DeliverySafetyStatus
  failureCount: number
  consecutiveFailures: number
  successCount: number
  lastFailureAt: string | null
  lastSuccessAt: string | null
  cooldownUntil: string | null
  circuitOpenedAt: string | null
  circuitReason: string | null
  requestsLastMinute: number
  requestsLastHour: number
  lastRequestAt: string | null
  metadata: Record<string, unknown> | null
  createdAt: string
  updatedAt: string
  providerAccount: {
    displayName: string
    providerType: string
    status: string
  }
}

export interface SafetySummary {
  totalTracked: number
  HEALTHY: number
  WARNING: number
  COOLDOWN: number
  CIRCUIT_OPEN: number
  BLOCKED: number
  highestFailureCounts: Array<{
    providerAccountId: string
    displayName: string
    failureCount: number
    consecutiveFailures: number
    safetyStatus: string
  }>
  highestRequestRates: Array<{
    providerAccountId: string
    displayName: string
    requestsLastMinute: number
    requestsLastHour: number
  }>
}

// ─── Query Params ──────────────────────────────────────────────────────────────

export interface GetConfirmationsParams {
  page?: number
  limit?: number
  status?: string
  reconciliationStatus?: string
  providerType?: string
}

export interface GetAccountsParams {
  page?: number
  limit?: number
  status?: string
  providerType?: string
}

// ─── API Client ───────────────────────────────────────────────────────────────

export const adminDeliveryApi = {
  // Providers
  getDeliveryProviders: async (): Promise<DeliveryProvider[]> => {
    const res = await adminHttpClient.get<DeliveryProvider[]>('/admin/delivery/providers')
    return Array.isArray(res.data) ? res.data : []
  },

  getDeliveryProvider: async (type: string): Promise<DeliveryProvider> => {
    const res = await adminHttpClient.get<DeliveryProvider>(`/admin/delivery/providers/${type}`)
    return res.data
  },

  // Accounts
  getDeliveryAccounts: async (params: GetAccountsParams = {}): Promise<DeliveryAccountsResponse> => {
    const res = await adminHttpClient.get<DeliveryAccountsResponse>('/admin/delivery/accounts', { params })
    return res.data
  },

  getDeliveryAccount: async (id: string): Promise<DeliveryProviderAccount> => {
    const res = await adminHttpClient.get<DeliveryProviderAccount>(`/admin/delivery/accounts/${id}`)
    return res.data
  },

  getDeliveryAccountSession: async (id: string): Promise<DeliveryAccountSession> => {
    const res = await adminHttpClient.get<DeliveryAccountSession>(`/admin/delivery/accounts/${id}/session`)
    return res.data
  },

  // Routing
  getDeliveryRoutingSummary: async (): Promise<DeliveryRoutingSummary> => {
    const res = await adminHttpClient.get<DeliveryRoutingSummary>('/admin/delivery/routing/summary')
    return res.data
  },

  getDeliveryRoutingProviders: async (): Promise<RoutingProviderView[]> => {
    const res = await adminHttpClient.get<RoutingProviderView[]>('/admin/delivery/routing/providers')
    return Array.isArray(res.data) ? res.data : []
  },

  testDeliveryRoute: async (payload: TestRoutePayload): Promise<DeliveryRoutePlan> => {
    const res = await adminHttpClient.post<DeliveryRoutePlan>('/admin/delivery/routing/test', payload)
    return res.data
  },

  // Confirmations
  getDeliveryConfirmations: async (params: GetConfirmationsParams = {}): Promise<ConfirmationsResponse> => {
    const res = await adminHttpClient.get<ConfirmationsResponse>('/admin/delivery/confirmations', { params })
    return res.data
  },

  getDeliveryConfirmationSummary: async (): Promise<ConfirmationsSummary> => {
    const res = await adminHttpClient.get<ConfirmationsSummary>('/admin/delivery/confirmations/summary')
    return res.data
  },

  getDeliveryConfirmationDiagnostics: async (): Promise<unknown> => {
    const res = await adminHttpClient.get('/admin/delivery/confirmations/diagnostics')
    return res.data
  },

  getDeliveryConfirmation: async (id: string): Promise<DeliveryConfirmation> => {
    const res = await adminHttpClient.get<DeliveryConfirmation>(`/admin/delivery/confirmations/${id}`)
    return res.data
  },

  reconcileDeliveryConfirmation: async (
    id: string,
    payload?: Record<string, unknown>,
  ): Promise<DeliveryConfirmation> => {
    const res = await adminHttpClient.post<DeliveryConfirmation>(
      `/admin/delivery/confirmations/${id}/reconcile`,
      payload ?? {},
    )
    return res.data
  },

  // Safety
  getDeliverySafety: async (): Promise<DeliverySafetyState[]> => {
    const res = await adminHttpClient.get<DeliverySafetyState[]>('/admin/delivery/safety')
    return Array.isArray(res.data) ? res.data : []
  },

  getDeliverySafetySummary: async (): Promise<SafetySummary> => {
    const res = await adminHttpClient.get<SafetySummary>('/admin/delivery/safety/summary')
    return res.data
  },

  getDeliverySafetyDiagnostics: async (): Promise<unknown> => {
    const res = await adminHttpClient.get('/admin/delivery/safety/diagnostics')
    return res.data
  },

  getDeliverySafetyDetail: async (id: string): Promise<unknown> => {
    const res = await adminHttpClient.get(`/admin/delivery/safety/${id}`)
    return res.data
  },

  triggerProviderCooldown: async (id: string, payload?: Record<string, unknown>): Promise<unknown> => {
    const res = await adminHttpClient.post(`/admin/delivery/safety/${id}/cooldown`, payload ?? {})
    return res.data
  },

  resetProviderSafety: async (id: string): Promise<unknown> => {
    const res = await adminHttpClient.post(`/admin/delivery/safety/${id}/reset`, {})
    return res.data
  },

  simulateProviderFailure: async (id: string): Promise<unknown> => {
    const res = await adminHttpClient.post(`/admin/delivery/safety/${id}/failure`, {})
    return res.data
  },

  simulateProviderSuccess: async (id: string): Promise<unknown> => {
    const res = await adminHttpClient.post(`/admin/delivery/safety/${id}/success`, {})
    return res.data
  },
}
