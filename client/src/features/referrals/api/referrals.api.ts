import { httpClient } from '@/lib/http-client'

export interface ReferralStats {
  referralCode: string | null
  referralLink: string | null
  totalInvites: number
  completedOrders: number
  totalEarnedStars: number
  bonusStars: number
  pendingRewards: number
  conversionRate: number
  history: ReferralEvent[]
}

export interface ReferralEvent {
  id: string
  userId?: string | null
  inviterUserId?: string | null
  invitedUserId?: string | null
  orderId?: string | null
  type: string
  message: string
  metadata?: Record<string, unknown> | null
  createdAt: string
}

export const referralsApi = {
  getMe: async (telegramId: string): Promise<ReferralStats> => {
    const res = await httpClient.get<ReferralStats>('/referrals/me', { params: { telegramId } })
    return res.data
  },

  track: async (telegramId: string, startParam: string): Promise<{ status: string; message: string }> => {
    const res = await httpClient.post('/referrals/track', { telegramId, startParam })
    return res.data
  },

  getHistory: async (telegramId: string): Promise<ReferralEvent[]> => {
    const res = await httpClient.get<ReferralEvent[]>('/referrals/history', { params: { telegramId } })
    return res.data
  },
}
