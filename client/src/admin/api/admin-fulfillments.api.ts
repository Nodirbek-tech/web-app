import { adminHttpClient } from './admin-http-client'
import { normalizePaginatedResponse } from '../utils/admin-normalizers'
import type {
  AdminFulfillment,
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
}
