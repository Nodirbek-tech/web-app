import { adminHttpClient } from './admin-http-client'
import { normalizePaginatedResponse } from '../utils/admin-normalizers'
import type {
  AdminDeliveryAttempt,
  AdminDeliveryEvent,
  AdminDeliveryHealth,
  AdminFulfillment,
  AdminFulfillmentDiagnostics,
  AdminFulfillmentRetryResponse,
  AdminFulfillmentsQuery,
  PaginatedResponse,
} from '../types/admin.types'

export const adminFulfillmentsApi = {
  getAll: async (query: AdminFulfillmentsQuery = {}): Promise<PaginatedResponse<AdminFulfillment>> => {
    const res = await adminHttpClient.get('/admin/fulfillments', { params: query })
    return normalizePaginatedResponse<AdminFulfillment>(res.data)
  },

  getById: async (id: string): Promise<AdminFulfillment> => {
    const res = await adminHttpClient.get<AdminFulfillment>(`/admin/fulfillments/${id}`)
    return res.data
  },

  retry: async (orderId: string): Promise<AdminFulfillmentRetryResponse> => {
    const res = await adminHttpClient.post<AdminFulfillmentRetryResponse>(
      `/admin/fulfillments/${orderId}/retry`,
    )
    return res.data
  },

  getDiagnostics: async (orderId: string): Promise<AdminFulfillmentDiagnostics> => {
    const res = await adminHttpClient.get<AdminFulfillmentDiagnostics>(
      `/admin/fulfillments/${orderId}/diagnostics`,
    )
    return res.data
  },

  getDeliveryAttempts: async (orderId: string): Promise<AdminDeliveryAttempt[]> => {
    const res = await adminHttpClient.get<AdminDeliveryAttempt[]>(
      `/admin/fulfillments/${orderId}/delivery-attempts`,
    )
    return res.data
  },

  getDeliveryTimeline: async (orderId: string): Promise<AdminDeliveryEvent[]> => {
    const res = await adminHttpClient.get<AdminDeliveryEvent[]>(
      `/admin/fulfillments/${orderId}/timeline`,
    )
    return res.data
  },

  getDeliveryHealth: async (): Promise<AdminDeliveryHealth> => {
    const res = await adminHttpClient.get<AdminDeliveryHealth>('/admin/telegram-delivery/health')
    return res.data
  },
}
