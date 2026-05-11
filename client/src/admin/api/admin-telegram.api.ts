import { adminHttpClient } from './admin-http-client'
import type {
  AdminTelegramBalance,
  AdminTelegramHealth,
  AdminTelegramProviderStatus,
} from '../types/admin.types'

export const adminTelegramApi = {
  getBalance: async (): Promise<AdminTelegramBalance> => {
    const res = await adminHttpClient.get<AdminTelegramBalance>('/admin/telegram/balance')
    return res.data
  },

  getProviderStatus: async (): Promise<AdminTelegramProviderStatus> => {
    const res = await adminHttpClient.get<AdminTelegramProviderStatus>(
      '/admin/telegram/provider-status',
    )
    return res.data
  },

  getHealth: async (): Promise<AdminTelegramHealth> => {
    const res = await adminHttpClient.get<AdminTelegramHealth>('/admin/telegram/health')
    return res.data
  },
}
