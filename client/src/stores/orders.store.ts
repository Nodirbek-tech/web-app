import { create } from 'zustand'
import { ordersApi } from '@/api/orders.api'
import type { OrderDetails } from '@/types'

interface OrdersStore {
  orders: OrderDetails[]
  currentOrder: OrderDetails | null
  loading: boolean
  historyLoading: boolean
  error: string | null
  fetchOrder: (orderNumber: string) => Promise<void>
  fetchOrderHistory: (telegramId: string | number) => Promise<void>
  pollOrder: (orderNumber: string, maxAttempts?: number) => Promise<void>
  clearCurrent: () => void
}

export const useOrdersStore = create<OrdersStore>((set, get) => ({
  orders: [],
  currentOrder: null,
  loading: false,
  historyLoading: false,
  error: null,

  fetchOrder: async (orderNumber) => {
    set({ loading: true, error: null })
    try {
      const order = await ordersApi.getByOrderNumber(orderNumber)
      set({ currentOrder: order, loading: false })
    } catch (e: unknown) {
      set({ error: e instanceof Error ? e.message : 'Failed to load order', loading: false })
    }
  },

  fetchOrderHistory: async (telegramId) => {
    set({ historyLoading: true, error: null })
    try {
      const orders = await ordersApi.getByTelegramId(telegramId)
      set({ orders, historyLoading: false })
    } catch (e: unknown) {
      set({ error: e instanceof Error ? e.message : 'Failed to load history', historyLoading: false })
    }
  },

  pollOrder: async (orderNumber, maxAttempts = 40) => {
    const TERMINAL = new Set(['COMPLETED', 'FAILED', 'CANCELLED', 'REFUNDED'])
    let attempts = 0

    const poll = async () => {
      if (attempts >= maxAttempts) return
      attempts++

      try {
        const order = await ordersApi.getByOrderNumber(orderNumber)
        set({ currentOrder: order })
        if (!TERMINAL.has(order.status)) {
          setTimeout(poll, 3_000)
        }
      } catch {
        if (attempts < maxAttempts) setTimeout(poll, 5_000)
      }
    }

    await poll()
  },

  clearCurrent: () => set({ currentOrder: null }),
}))

export const TERMINAL_ORDER_STATUSES = new Set([
  'COMPLETED',
  'FAILED',
  'CANCELLED',
  'REFUNDED',
] as const)

export const isTerminalOrderStatus = (status: string): boolean =>
  TERMINAL_ORDER_STATUSES.has(status as never)
