import { create } from 'zustand'
import { getTelegramUser, tg } from '@/lib/telegram'
import type { TelegramUser } from '@/types'

const REFERRAL_TRACKED_KEY = 'sp_ref_tracked'

interface AppStore {
  user: TelegramUser | null
  isReady: boolean
  initApp: () => void
}

export const useAppStore = create<AppStore>((set) => ({
  user: null,
  isReady: false,
  initApp: () => {
    tg.ready()
    tg.expand()
    const user = getTelegramUser()
    set({ user, isReady: true })

    // Handle referral start_param — fire and forget, deduplicated via sessionStorage
    const startParam = tg.initDataUnsafe?.start_param
    if (startParam?.startsWith('ref_') && user && !sessionStorage.getItem(REFERRAL_TRACKED_KEY)) {
      sessionStorage.setItem(REFERRAL_TRACKED_KEY, '1')
      fetch('/api/v1/referrals/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ telegramId: String(user.id), startParam }),
      }).catch(() => {})
    }
  },
}))
