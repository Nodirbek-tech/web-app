import { create } from 'zustand'
import { getTelegramUser, tg } from '@/lib/telegram'
import type { TelegramUser } from '@/types'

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
  },
}))
