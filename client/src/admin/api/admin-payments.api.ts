import { adminHttpClient } from './admin-http-client'
import { normalizePaginatedResponse } from '../utils/admin-normalizers'
import type {
  AdminPayment,
  AdminPaymentsQuery,
  AdminProvidersHealth,
  AdminProvidersStatus,
  PaginatedResponse,
} from '../types/admin.types'

export interface ReconciliationSummary {
  provider: string
  from: string
  to: string
  totalTransactions: number
  successCount: number
  failedCount: number
  cancelledCount: number
  expiredCount: number
  pendingCount: number
  totalAmountUzs: number
}

export const adminPaymentsApi = {
  getAll: async (query: AdminPaymentsQuery = {}): Promise<PaginatedResponse<AdminPayment>> => {
    const res = await adminHttpClient.get('/admin/payments', { params: query })
    return normalizePaginatedResponse<AdminPayment>(res.data)
  },

  getById: async (id: string): Promise<{ payment: AdminPayment; webhookLogs: unknown[] }> => {
    const res = await adminHttpClient.get(`/admin/payments/${id}`)
    const data = res.data as Record<string, unknown>
    return {
      payment: (data.transaction ?? data.payment ?? data) as AdminPayment,
      webhookLogs: Array.isArray(data.webhookLogs) ? data.webhookLogs : [],
    }
  },

  getProvidersStatus: async (): Promise<AdminProvidersStatus> => {
    const res = await adminHttpClient.get<AdminProvidersStatus>('/admin/payments/providers/status')
    return res.data
  },

  getProvidersHealth: async (): Promise<AdminProvidersHealth> => {
    const res = await adminHttpClient.get<AdminProvidersHealth>('/admin/payments/providers/health')
    return res.data
  },

  getReconciliation: async (
    provider: string,
    fromDate?: string,
    toDate?: string,
  ): Promise<ReconciliationSummary> => {
    const res = await adminHttpClient.get<ReconciliationSummary>('/admin/payments/reconciliation', {
      params: { provider, ...(fromDate ? { fromDate } : {}), ...(toDate ? { toDate } : {}) },
    })
    return res.data
  },
}
