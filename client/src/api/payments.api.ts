import { httpClient } from '@/lib/http-client'
import type { CreatePaymentSessionRequest, PaymentSession, PaymentStatus } from '@/types'

export interface MockWebhookRequest {
  providerTransactionId: string
  status: 'SUCCESS' | 'FAILED'
  amountUzs: number
  signature: string
}

export const paymentsApi = {
  createSession: async (dto: CreatePaymentSessionRequest): Promise<PaymentSession> => {
    const res = await httpClient.post<PaymentSession>('/payments/create-session', dto)
    return res.data
  },

  getStatus: async (orderNumber: string): Promise<PaymentStatus> => {
    const res = await httpClient.get<PaymentStatus>(`/payments/${orderNumber}/status`)
    return res.data
  },

  mockWebhook: async (dto: MockWebhookRequest): Promise<void> => {
    await httpClient.post('/payments/webhook/mock', dto)
  },
}
