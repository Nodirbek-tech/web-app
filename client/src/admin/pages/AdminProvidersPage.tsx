import { useEffect, useState } from 'react'
import { CreditCard, Activity, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react'
import { AdminPageHeader } from '../components/AdminPageHeader'
import { AdminRefreshButton } from '../components/AdminRefreshButton'
import { AdminErrorState } from '../components/AdminErrorState'
import { AdminHealthDot } from '../components/AdminStatusBadge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { adminPaymentsApi } from '../api/admin-payments.api'
import { fmtDateTime } from '../utils/admin-formatters'
import type { AdminProvidersHealth, AdminProvidersStatus } from '../types/admin.types'

export function AdminProvidersPage() {
  const [health, setHealth] = useState<AdminProvidersHealth | null>(null)
  const [status, setStatus] = useState<AdminProvidersStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const [healthRes, statusRes] = await Promise.allSettled([
        adminPaymentsApi.getProvidersHealth(),
        adminPaymentsApi.getProvidersStatus(),
      ])
      if (healthRes.status === 'fulfilled') setHealth(healthRes.value)
      if (statusRes.status === 'fulfilled') setStatus(statusRes.value)
      if (healthRes.status === 'rejected' && statusRes.status === 'rejected') {
        setError('Failed to load provider data')
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load providers')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  return (
    <div className="p-6">
      <AdminPageHeader
        title="Payment Providers"
        description="Health and configuration for all payment integrations"
        actions={<AdminRefreshButton onClick={load} loading={loading} />}
      />

      {error && !health && !status && (
        <AdminErrorState message={error} onRetry={load} />
      )}

      {/* Overall health summary */}
      {health && (
        <div className={`flex items-center gap-3 p-4 rounded-xl border mb-6 ${
          health.allHealthy
            ? 'bg-emerald-500/10 border-emerald-500/20'
            : 'bg-red-500/10 border-red-500/20'
        }`}>
          {health.allHealthy
            ? <CheckCircle2 size={18} className="text-emerald-400" />
            : <XCircle size={18} className="text-red-400" />}
          <div>
            <p className={`text-sm font-semibold ${health.allHealthy ? 'text-emerald-400' : 'text-red-400'}`}>
              {health.allHealthy ? 'All providers healthy' : 'One or more providers have issues'}
            </p>
            <p className="text-xs text-zinc-500">Mode: {health.activeMode} · Checked {fmtDateTime(health.checkedAt)}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Provider Health */}
        {health && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity size={16} className="text-primary" />
                Provider Health
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {health.providers.map((p) => (
                  <div
                    key={p.provider}
                    className={`flex items-center justify-between p-3 rounded-lg border ${
                      p.healthy ? 'bg-zinc-900 border-zinc-800' : 'bg-red-950/20 border-red-500/20'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <AdminHealthDot healthy={p.healthy} />
                      <div>
                        <p className="text-sm font-semibold text-zinc-200">{p.provider}</p>
                        {p.error && <p className="text-xs text-red-400 mt-0.5">{p.error}</p>}
                      </div>
                    </div>
                    <div className="text-right">
                      {p.latencyMs != null && (
                        <p className={`text-xs tabular-nums ${p.latencyMs > 500 ? 'text-amber-400' : 'text-zinc-500'}`}>
                          {p.latencyMs}ms
                        </p>
                      )}
                      <p className="text-xs text-zinc-600">{fmtDateTime(p.checkedAt)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Provider Status / Configuration */}
        {status && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard size={16} className="text-zinc-400" />
                Provider Configuration
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-zinc-500 mb-3">Active mode: <span className="font-mono text-zinc-300">{status.activeMode}</span></p>
              <div className="space-y-3">
                {status.providers.map((p) => (
                  <div key={p.provider} className="p-3 rounded-lg border border-zinc-800 bg-zinc-900">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-sm font-semibold text-zinc-200">{p.provider}</p>
                      <div className="flex items-center gap-1.5">
                        <AdminHealthDot healthy={p.configured} />
                        <span className={`text-xs ${p.configured ? 'text-emerald-400' : 'text-zinc-500'}`}>
                          {p.configured ? 'Configured' : 'Not configured'}
                        </span>
                      </div>
                    </div>
                    {p.mode && (
                      <p className="text-xs text-zinc-500">Mode: <span className="font-mono text-zinc-400">{p.mode}</span></p>
                    )}
                    {p.testMode !== undefined && (
                      <p className="text-xs text-zinc-500">
                        {p.testMode ? (
                          <span className="text-amber-400">⚠ Test mode active</span>
                        ) : (
                          <span className="text-emerald-400">✓ Live mode</span>
                        )}
                      </p>
                    )}
                    {p.features && p.features.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {p.features.map((f) => (
                          <span key={f} className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 font-mono">
                            {f}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <p className="text-xs text-zinc-600 mt-3">As of {fmtDateTime(status.timestamp)}</p>
            </CardContent>
          </Card>
        )}
      </div>

      {loading && !health && !status && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mt-2">
          {[0, 1].map((i) => (
            <div key={i} className="rounded-xl border border-zinc-800 bg-zinc-900 p-5 h-48 animate-pulse" />
          ))}
        </div>
      )}

      {!loading && !error && !health && !status && (
        <div className="flex items-center gap-2 p-4 rounded-xl border border-amber-500/20 bg-amber-500/10">
          <AlertTriangle size={16} className="text-amber-400" />
          <p className="text-sm text-amber-400">Provider data unavailable</p>
        </div>
      )}
    </div>
  )
}
