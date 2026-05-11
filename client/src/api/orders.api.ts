import { httpClient } from '@/lib/http-client'
import type { CreateOrderRequest, Order, OrderDetails } from '@/types'

export const ordersApi = {
  create: async (dto: CreateOrderRequest): Promise<Order> => {
    const res = await httpClient.post<Order>('/orders', dto)
    return res.data
  },

  getByOrderNumber: async (orderNumber: string): Promise<OrderDetails> => {
    const res = await httpClient.get<OrderDetails>(`/orders/${orderNumber}`)
    return res.data
  },

  getByTelegramId: async (telegramId: string | number, limit = 20): Promise<OrderDetails[]> => {
    const res = await httpClient.get<OrderDetails[]>('/orders', {
      params: { telegramId: String(telegramId), limit },
    })
    return res.data
  },
}
