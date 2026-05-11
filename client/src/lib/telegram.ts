import type { TelegramUser } from '@/types'

interface TelegramWebApp {
  initData: string
  initDataUnsafe: {
    user?: TelegramUser
    auth_date?: number
    hash?: string
    start_param?: string
  }
  colorScheme: 'dark' | 'light'
  themeParams: {
    bg_color?: string
    text_color?: string
    hint_color?: string
    link_color?: string
    button_color?: string
    button_text_color?: string
  }
  isExpanded: boolean
  viewportHeight: number
  viewportStableHeight: number
  platform: string
  version: string
  expand(): void
  close(): void
  ready(): void
  openLink(url: string, options?: { try_instant_view?: boolean }): void
  openTelegramLink(url: string): void
  HapticFeedback: {
    impactOccurred(style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft'): void
    notificationOccurred(type: 'error' | 'success' | 'warning'): void
    selectionChanged(): void
  }
  BackButton: {
    isVisible: boolean
    show(): void
    hide(): void
    onClick(fn: () => void): void
    offClick(fn: () => void): void
  }
  MainButton: {
    text: string
    color: string
    textColor: string
    isVisible: boolean
    isActive: boolean
    isProgressVisible: boolean
    setText(text: string): void
    show(): void
    hide(): void
    enable(): void
    disable(): void
    showProgress(leaveActive?: boolean): void
    hideProgress(): void
    onClick(fn: () => void): void
    offClick(fn: () => void): void
  }
  sendData(data: string): void
  showAlert(message: string, callback?: () => void): void
  showConfirm(message: string, callback?: (confirmed: boolean) => void): void
}

declare global {
  interface Window {
    Telegram?: {
      WebApp: TelegramWebApp
    }
  }
}

const DEV_USER: TelegramUser = {
  id: 123456789,
  first_name: 'Dev',
  last_name: 'User',
  username: 'dev_starpay',
  language_code: 'en',
}

const noop = () => {}

const mockWebApp: TelegramWebApp = {
  initData: '',
  initDataUnsafe: { user: DEV_USER },
  colorScheme: 'dark',
  themeParams: {
    bg_color: '#0a0a0a',
    text_color: '#ffffff',
    button_color: '#2aabee',
    button_text_color: '#ffffff',
  },
  isExpanded: true,
  viewportHeight: window.innerHeight,
  viewportStableHeight: window.innerHeight,
  platform: 'unknown',
  version: '6.0',
  expand: noop,
  close: noop,
  ready: noop,
  openLink: (url) => window.open(url, '_blank'),
  openTelegramLink: (url) => window.open(url, '_blank'),
  HapticFeedback: {
    impactOccurred: noop,
    notificationOccurred: noop,
    selectionChanged: noop,
  },
  BackButton: {
    isVisible: false,
    show: noop,
    hide: noop,
    onClick: noop,
    offClick: noop,
  },
  MainButton: {
    text: '',
    color: '#2aabee',
    textColor: '#ffffff',
    isVisible: false,
    isActive: true,
    isProgressVisible: false,
    setText: noop,
    show: noop,
    hide: noop,
    enable: noop,
    disable: noop,
    showProgress: noop,
    hideProgress: noop,
    onClick: noop,
    offClick: noop,
  },
  sendData: noop,
  showAlert: (msg, cb) => {
    alert(msg)
    cb?.()
  },
  showConfirm: (msg, cb) => {
    const result = confirm(msg)
    cb?.(result)
  },
}

export const tg: TelegramWebApp =
  typeof window !== 'undefined' && window.Telegram?.WebApp
    ? window.Telegram.WebApp
    : mockWebApp

export const isTelegramWebApp = (): boolean =>
  typeof window !== 'undefined' && !!window.Telegram?.WebApp?.initData

export const getTelegramUser = (): TelegramUser | null => {
  const user = tg.initDataUnsafe?.user
  if (user) return user
  if (!isTelegramWebApp()) return DEV_USER
  return null
}

export const haptic = {
  light: () => tg.HapticFeedback.impactOccurred('light'),
  medium: () => tg.HapticFeedback.impactOccurred('medium'),
  heavy: () => tg.HapticFeedback.impactOccurred('heavy'),
  success: () => tg.HapticFeedback.notificationOccurred('success'),
  error: () => tg.HapticFeedback.notificationOccurred('error'),
  warning: () => tg.HapticFeedback.notificationOccurred('warning'),
  select: () => tg.HapticFeedback.selectionChanged(),
}
