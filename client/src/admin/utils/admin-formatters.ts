export function fmtUzs(amount: number | null | undefined): string {
  if (amount === null || amount === undefined) return '—'
  if (amount >= 1_000_000) return `${(amount / 1_000_000).toFixed(1)}M UZS`
  if (amount >= 1_000) return `${Math.round(amount / 1_000)}K UZS`
  return `${amount.toLocaleString('ru-RU')} UZS`
}

export function fmtUzsFull(amount: number | null | undefined): string {
  if (amount === null || amount === undefined) return '—'
  return `${amount.toLocaleString('ru-RU')} UZS`
}

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
}

export function fmtDateTimeShort(iso: string | null | undefined): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('en-US', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

export function fmtTimeAgo(iso: string | null | undefined): string {
  if (!iso) return '—'
  const ms = Date.now() - new Date(iso).getTime()
  const s = Math.floor(ms / 1000)
  if (s < 60) return 'just now'
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  const d = Math.floor(h / 24)
  if (d < 30) return `${d}d ago`
  return fmtDate(iso)
}

export function fmtUserName(user: {
  firstName?: string | null
  lastName?: string | null
  username?: string | null
  telegramId?: string | null
} | null | undefined): string {
  if (!user) return '—'
  const name = [user.firstName, user.lastName].filter(Boolean).join(' ')
  if (name) return name
  if (user.username) return `@${user.username}`
  return user.telegramId ? `#${user.telegramId}` : 'Unknown'
}

export function fmtProvider(provider: string | null | undefined): string {
  if (!provider) return '—'
  switch (provider.toUpperCase()) {
    case 'MOCK': return 'Mock'
    case 'PAYME': return 'Payme'
    case 'CLICK': return 'Click'
    default: return provider
  }
}

export function fmtProductType(type: string | null | undefined): string {
  if (!type) return '—'
  switch (type) {
    case 'TELEGRAM_STARS': return '⭐ Stars'
    case 'TELEGRAM_PREMIUM': return '👑 Premium'
    default: return type
  }
}

export function truncate(str: string | null | undefined, max = 20): string {
  if (!str) return '—'
  if (str.length <= max) return str
  return str.slice(0, max) + '…'
}
