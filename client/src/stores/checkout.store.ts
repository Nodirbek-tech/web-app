import { create } from 'zustand'
import { ordersApi } from '@/api/orders.api'
import { paymentsApi } from '@/api/payments.api'
import { generateIdempotencyKey } from '@/lib/utils'
import type { Order, PaymentProvider, PaymentSession, Product } from '@/types'

const DEFAULT_PROVIDER: PaymentProvider = import.meta.env.DEV ? 'MOCK' : 'PAYME'

interface CheckoutStore {
  product: Product | null
  provider: PaymentProvider
  order: Order | null
  session: PaymentSession | null
  loading: boolean
  error: string | null
  setProduct: (product: Product) => void
  setProvider: (provider: PaymentProvider) => void
  checkout: (params: {
    telegramId: number
    firstName?: string
    lastName?: string
    username?: string
  }) => Promise<{ orderNumber: string; paymentUrl: string }>
  reset: () => void
}

export const useCheckoutStore = create<CheckoutStore>((set, get) => ({
  product: null,
  provider: DEFAULT_PROVIDER,
  order: null,
  session: null,
  loading: false,
  error: null,

  setProduct: (product) => set({ product }),

  setProvider: (provider) => set({ provider }),

  checkout: async ({ telegramId, firstName, lastName, username }) => {
    const { product, provider } = get()
    if (!product) throw new Error('No product selected')

    set({ loading: true, error: null })
    try {
      const order = await ordersApi.create({
        telegramId: String(telegramId),
        firstName,
        lastName,
        username,
        productId: product.id,
        quantity: 1,
        idempotencyKey: generateIdempotencyKey(),
      })

      const session = await paymentsApi.createSession({
        orderNumber: order.orderNumber,
        provider,
      })

      if (provider === 'MOCK') {
        await paymentsApi.mockWebhook({
          providerTransactionId: session.providerTransactionId,
          status: 'SUCCESS',
          amountUzs: session.amountUzs,
          signature: 'mock_valid_signature',
        })
      }

      set({ order, session, loading: false })
      return { orderNumber: order.orderNumber, paymentUrl: session.paymentUrl }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Checkout failed'
      set({ error: msg, loading: false })
      throw new Error(msg)
    }
  },

  reset: () =>
    set({ product: null, provider: DEFAULT_PROVIDER, order: null, session: null, loading: false, error: null }),
}))
