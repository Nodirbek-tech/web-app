import { useEffect, useState } from 'react'
import { CheckCircle, XCircle, Loader2, Activity } from 'lucide-react'
import { AdminLoadingState } from '../components/AdminLoadingState'
import { AdminErrorState } from '../components/AdminErrorState'
import { AdminRefreshButton } from '../components/AdminRefreshButton'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { adminFulfillmentsApi } from '../api/admin-fulfillments.api'
import { fmtDateTime } from '../utils/admin-formatters'
import type { AdminDeliveryHealth } from '../types/admin.types'

function HealthIndicator({ healthy }: { healthy?: boolean }) {
  if (healthy) {
    return (
      <div className="flex items-center gap-1.5 text-green-400">
        <CheckCircle size={14} />
        <span className="text-xs font-medium">Healthy</span>
      </div>
    )
  }
  return (
    <div className="flex items-center gap-1.5 text-red-400">
      <XCircle size={14} />
      <span className="text-xs font-medium">Unhealthy</span>
    </div>
  )
}

interface ProviderSectionProps {
  title: string
  providerName: string
  health?: AdminDeliveryHealth['starsProviderHealth']
  capabilities?: AdminDeliveryHealth['starsCapabilities']
  rateLimit?: { count: number; limit: number; windowRemainingMs: number } | null
}

function ProviderSection({ title, providerName, health, capabilities, rateLimit }: ProviderSectionProps) {
  const caps = capabilities ?? null
  const isHealthy = health?.healthy ?? false

  return (
    <Card className={isHealthy ? '' : 'border-red-500/20'}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm">{title}</CardTitle>
          <HealthIndicator healthy={isHealthy} />
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
          <span className="text-zinc-500">Provider</span>
          <span className="text-zinc-200 font-mono">{providerName || '—'}</span>
          {health?.latencyMs != null && (
            <>
              <span className="text-zinc-500">Latency</span>
              <span className="text-zinc-200">{health.latencyMs}ms</span>
            </>
          )}
          {health?.checkedAt && (
            <>
              <span className="text-zinc-500">Checked At</span>
              <span className="text-zinc-200">{fmtDateTime(health.checkedAt)}</span>
            </>
          )}
          {health?.error && (
            <>
              <span className="text-zinc-500">Error</span>
              <span className="text-red-400">{health.error}</span>
            </>
          )}
        </div>

        <div>
          <p className="text-xs font-medium text-zinc-500 mb-2">Capabilities</p>
          {caps ? (
            <div className="space-y-1">
              <div className="flex items-center gap-1.5">
                {caps.canDeliver ? (
                  <CheckCircle size={11} className="text-green-500 flex-shrink-0" />
                ) : (
                  <XCircle size={11} className="text-zinc-600 flex-shrink-0" />
                )}
                <span className={`text-xs ${caps.canDeliver ? 'text-zinc-300' : 'text-zinc-600'}`}>
                  Can Deliver
                </span>
              </div>
              {caps.maxPerDelivery != null && (
                <p className="text-xs text-zinc-500">
                  Max per delivery: <span className="text-zinc-300">{caps.maxPerDelivery}</span>
                </p>
              )}
              {'supportedMonths' in (caps as object) && Array.isArray((caps as unknown as { supportedMonths?: number[] }).supportedMonths) && (
                <p className="text-xs text-zinc-500">
                  Supported months:{' '}
                  <span className="text-zinc-300">
                    {((caps as unknown as { supportedMonths: number[] }).supportedMonths).join(', ')}
                  </span>
                </p>
              )}
              <p className="text-xs text-zinc-500">
                Rate limit: <span className="text-zinc-300">{caps.rateLimitPerMinute}/min</span>
              </p>
            </div>
          ) : (
            <p className="text-xs text-zinc-600">No capability data available.</p>
          )}
        </div>

        <div>
          <p className="text-xs font-medium text-zinc-500 mb-2">Rate Limit Status</p>
          {rateLimit ? (
            <>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs mb-2">
                <span className="text-zinc-500">Requests in window</span>
                <span className="text-zinc-200">{rateLimit.count} / {rateLimit.limit}</span>
                <span className="text-zinc-500">Window remaining</span>
                <span className="text-zinc-200">{Math.round(rateLimit.windowRemainingMs / 1000)}s</span>
              </div>
              <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{
                    width: `${rateLimit.limit > 0 ? Math.min(100, (rateLimit.count / rateLimit.limit) * 100) : 0}%`,
                  }}
                />
              </div>
            </>
          ) : (
            <p className="text-xs text-zinc-600">No rate limit data available.</p>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

export function AdminDeliveryHealthPage() {
  const [health, setHealth] = useState<AdminDeliveryHealth | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)

  const load = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true)
    else setLoading(true)
    setError(null)
    try {
      setHealth(await adminFulfillmentsApi.getDeliveryHealth())
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load delivery health')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => { load() }, [])

  if (loading) return <div className="p-6"><AdminLoadingState rows={8} /></div>
  if (error) return <div className="p-6"><AdminErrorState message={error} onRetry={() => load()} /></div>
  if (!health) return <div className="p-6"><AdminErrorState message="No health data returned." onRetry={() => load()} /></div>

  const starsHealthy = health.starsProviderHealth?.healthy ?? false
  const premiumHealthy = health.premiumProviderHealth?.healthy ?? false
  const overallHealthy = starsHealthy && premiumHealthy

  return (
    <div className="p-6 max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Activity size={20} />
            Delivery Health
          </h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            Mode: <Badge className="text-[11px] bg-zinc-800 text-zinc-300 border-zinc-700 ml-1">{health.providerMode ?? '—'}</Badge>
          </p>
        </div>
        <div className="flex items-center gap-2">
          {refreshing && <Loader2 size={16} className="text-zinc-500 animate-spin" />}
          <AdminRefreshButton onClick={() => load(true)} loading={refreshing} />
        </div>
      </div>

      {/* Overall status banner */}
      <Card className={overallHealthy ? 'border-green-500/20' : 'border-red-500/20'}>
        <CardContent className="py-4">
          <div className="flex items-center gap-3">
            {overallHealthy ? (
              <div className="w-10 h-10 rounded-full bg-green-500/15 flex items-center justify-center flex-shrink-0">
                <CheckCircle size={20} className="text-green-400" />
              </div>
            ) : (
              <div className="w-10 h-10 rounded-full bg-red-500/15 flex items-center justify-center flex-shrink-0">
                <XCircle size={20} className="text-red-400" />
              </div>
            )}
            <div>
              <p className="text-sm font-semibold text-white">
                {overallHealthy ? 'All delivery providers healthy' : 'Delivery provider issues detected'}
              </p>
              <p className="text-xs text-zinc-500">
                Real delivery:{' '}
                {health.realDeliveryEnabled ? (
                  <span className="text-green-400">Enabled</span>
                ) : (
                  <span className="text-amber-400">Disabled (mock mode)</span>
                )}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Provider cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <ProviderSection
          title="Stars Provider"
          providerName={health.starsProvider ?? '—'}
          health={health.starsProviderHealth}
          capabilities={health.starsCapabilities}
          rateLimit={health.rateLimitStatus?.starsProvider}
        />
        <ProviderSection
          title="Premium Provider"
          providerName={health.premiumProvider ?? '—'}
          health={health.premiumProviderHealth}
          capabilities={health.premiumCapabilities}
          rateLimit={health.rateLimitStatus?.premiumProvider}
        />
      </div>

      {health.checkedAt && (
        <p className="text-xs text-zinc-600 text-right">Last checked: {fmtDateTime(health.checkedAt)}</p>
      )}
    </div>
  )
}
