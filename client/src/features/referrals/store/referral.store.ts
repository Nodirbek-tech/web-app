import { create } from 'zustand'
import { referralsApi, ReferralStats } from '../api/referrals.api'

interface ReferralStore {
  stats: ReferralStats | null
  loading: boolean
  error: string | null
  fetchStats: (telegramId: string) => Promise<void>
}

export const useReferralStore = create<ReferralStore>((set) => ({
  stats: null,
  loading: false,
  error: null,

  fetchStats: async (telegramId: string) => {
    set({ loading: true, error: null })
    try {
      const stats = await referralsApi.getMe(telegramId)
      set({ stats, loading: false })
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to load referral data'
      set({ error: msg, loading: false })
    }
  },
}))
