import { adminHttpClient } from './admin-http-client'
import { normalizePaginatedResponse } from '../utils/admin-normalizers'
import type { AdminOrder, AdminOrdersQuery, PaginatedResponse } from '../types/admin.types'

export const adminOrdersApi = {
  getAll: async (query: AdminOrdersQuery = {}): Promise<PaginatedResponse<AdminOrder>> => {
    const res = await adminHttpClient.get('/admin/orders', { params: query })
    return normalizePaginatedResponse<AdminOrder>(res.data)
  },

  getById: async (id: string): Promise<AdminOrder> => {
    const res = await adminHttpClient.get<AdminOrder>(`/admin/orders/${id}`)
    return res.data
  },

  updateStatus: async (id: string, status: string, reason?: string): Promise<AdminOrder> => {
    const res = await adminHttpClient.patch<AdminOrder>(`/admin/orders/${id}/status`, {
      status,
      ...(reason ? { reason } : {}),
    })
    return res.data
  },
}
