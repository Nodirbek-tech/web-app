import { useEffect, useState } from 'react'
import { Star, Activity, Bot, Zap, AlertTriangle, CheckCircle2 } from 'lucide-react'
import { AdminPageHeader } from '../components/AdminPageHeader'
import { AdminRefreshButton } from '../components/AdminRefreshButton'
import { AdminErrorState } from '../components/AdminErrorState'
import { AdminHealthDot } from '../components/AdminStatusBadge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { adminTelegramApi } from '../api/admin-telegram.api'
import { fmtDateTime } from '../utils/admin-formatters'
import type { AdminTelegramBalance, AdminTelegramHealth, AdminTelegramProviderStatus } from '../types/admin.types'

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 border-b border-zinc-800 last:border-0">
      <span className="text-sm text-zinc-500 flex-shrink-0 w-48">{label}</span>
      <span className="text-sm text-zinc-200 text-right">{value}</span>
    </div>
  )
}

function BoolRow({ label, value }: { label: string; value: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 border-b border-zinc-800 last:border-0">
      <span className="text-sm text-zinc-500 flex-shrink-0 w-48">{label}</span>
      <span className="flex items-center gap-1.5">
        <AdminHealthDot healthy={value} />
        <span className={`text-sm ${value ? 'text-emerald-400' : 'text-red-400'}`}>{value ? 'Yes' : 'No'}</span>
      </span>
    </div>
  )
}

export function AdminTelegramBalancePage() {
  const [balance, setBalance] = useState<AdminTelegramBalance | null>(null)
  const [health, setHealth] = useState<AdminTelegramHealth | null>(null)
  const [providerStatus, setProviderStatus] = useState<AdminTelegramProviderStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const [balRes, healthRes, statusRes] = await Promise.allSettled([
        adminTelegramApi.getBalance(),
        adminTelegramApi.getHealth(),
        adminTelegramApi.getProviderStatus(),
      ])
      if (balRes.status === 'fulfilled') setBalance(balRes.value)
      if (healthRes.status === 'fulfilled') setHealth(healthRes.value)
      if (statusRes.status === 'fulfilled') setProviderStatus(statusRes.value)

      if (balRes.status === 'rejected' && healthRes.status === 'rejected') {
        setError('Failed to load Telegram data')
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load Telegram data')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const healthColor = health?.status === 'HEALTHY' ? 'text-emerald-400' : health?.status === 'DEGRADED' ? 'text-amber-400' : 'text-red-400'

  return (
    <div className="p-6">
      <AdminPageHeader
        title="Telegram Balance"
        description="Bot health, Stars balance, and provider configuration"
        actions={<AdminRefreshButton onClick={load} loading={loading} />}
      />

      {error && !balance && !health && (
        <AdminErrorState message={error} onRetry={load} />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Balance card */}
        <div className="lg:col-span-2 space-y-5">
          {balance && (
            <Card className={balance.lowBalance ? 'border-amber-500/30' : undefined}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <Star size={16} className="text-stars" />
                    Stars Balance
                  </CardTitle>
                  {balance.lowBalance && (
                    <span className="flex items-center gap-1.5 text-xs text-amber-400">
                      <AlertTriangle size={13} />
                      Low Balance
                    </span>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {balance.balanceKnown ? (
                  <div className="mb-4">
                    <p className="text-4xl font-bold text-stars tabular-nums">
                      {balance.availableStars?.toLocaleString() ?? '—'}
                    </p>
                    <p className="text-sm text-zinc-500 mt-1">Available Stars</p>
                    {balance.reservedStars != null && balance.reservedStars > 0 && (
                      <p className="text-sm text-zinc-600 mt-0.5">{balance.reservedStars.toLocaleString()} reserved</p>
                    )}
                    {balance.threshold != null && (
                      <p className="text-xs text-zinc-600 mt-2">Low balance threshold: {balance.threshold.toLocaleString()} Stars</p>
                    )}
                  </div>
                ) : (
                  <div className="mb-4 flex items-center gap-2">
                    <AlertTriangle size={16} className="text-amber-400" />
                    <span className="text-zinc-400">{balance.message ?? 'Balance unknown (mock mode)'}</span>
                  </div>
                )}
                <InfoRow label="Provider" value={balance.provider} />
                <InfoRow label="Checked At" value={fmtDateTime(balance.checkedAt)} />
              </CardContent>
            </Card>
          )}

          {health && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Activity size={16} className="text-primary" />
                  Bot Health
                </CardTitle>
              </CardHeader>
              <CardContent>
                <InfoRow label="Status" value={
                  <span className={`font-semibold ${healthColor}`}>{health.status}</span>
                } />
                <InfoRow label="Provider Mode" value={health.providerMode} />
                <InfoRow label="Provider Name" value={health.providerName} />
                <BoolRow label="Bot Configured" value={health.botConfigured} />
                <BoolRow label="API Reachable" value={health.apiReachable} />
                {health.botUsername && <InfoRow label="Bot Username" value={`@${health.botUsername}`} />}
                {health.errors && health.errors.length > 0 && (
                  <div className="mt-3 p-3 rounded-lg bg-red-500/10 border border-red-500/20">
                    <p className="text-xs font-semibold text-red-400 mb-1">Errors</p>
                    {health.errors.map((e, i) => (
                      <p key={i} className="text-xs text-red-300">{e}</p>
                    ))}
                  </div>
                )}
                <InfoRow label="Checked At" value={fmtDateTime(health.checkedAt)} />
              </CardContent>
            </Card>
          )}
        </div>

        {/* Provider status */}
        {providerStatus && (
          <div>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Bot size={16} className="text-zinc-400" />
                  Provider Config
                </CardTitle>
              </CardHeader>
              <CardContent>
                <InfoRow label="Mode" value={<span className="font-mono text-xs">{providerStatus.providerMode}</span>} />
                <InfoRow label="Provider" value={providerStatus.providerName} />
                <BoolRow label="Bot Configured" value={providerStatus.botConfigured} />
                <BoolRow label="Real Delivery" value={providerStatus.realDeliveryEnabled} />
                <BoolRow label="Stars Enabled" value={providerStatus.starsDeliveryEnabled} />
                <BoolRow label="Premium Enabled" value={providerStatus.premiumDeliveryEnabled} />
                <BoolRow label="Balance Known" value={providerStatus.balanceKnown} />
                <InfoRow label="API Base URL" value={<span className="font-mono text-xs text-zinc-500">{providerStatus.apiBaseUrl}</span>} />
                <InfoRow label="Timestamp" value={fmtDateTime(providerStatus.timestamp)} />
              </CardContent>
            </Card>

            {health?.status === 'HEALTHY' && (
              <div className="mt-4 flex items-center gap-2 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                <CheckCircle2 size={15} className="text-emerald-400" />
                <p className="text-sm text-emerald-400">Telegram bot is operating normally</p>
              </div>
            )}

            {health?.status === 'DEGRADED' && (
              <div className="mt-4 flex items-center gap-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
                <AlertTriangle size={15} className="text-amber-400" />
                <p className="text-sm text-amber-400">Some features may be degraded</p>
              </div>
            )}

            {health?.status === 'UNHEALTHY' && (
              <div className="mt-4 flex items-center gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20">
                <Zap size={15} className="text-red-400" />
                <p className="text-sm text-red-400">Telegram bot is unhealthy — check errors above</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
