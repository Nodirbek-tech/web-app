import { useEffect, useState } from 'react'
import {
  Cpu,
  Users,
  Star,
  Crown,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  Loader2,
  ChevronDown,
  ChevronRight,
} from 'lucide-react'
import { AdminPageHeader } from '../components/AdminPageHeader'
import { AdminRefreshButton } from '../components/AdminRefreshButton'
import { AdminErrorState } from '../components/AdminErrorState'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { fmtDateTime, fmtTimeAgo } from '../utils/admin-formatters'
import {
  adminDeliveryApi,
  type DeliveryProvider,
  type DeliveryProviderAccount,
  type DeliveryAccountSession,
  type ProviderHealthStatus,
  type DeliveryProviderAccountStatus,
  type DeliveryProviderSessionStatus,
} from '../api/admin-delivery.api'

// ─── Status Helpers ────────────────────────────────────────────────────────────

const HEALTH_CONFIG: Record<ProviderHealthStatus, { label: string; cls: string }> = {
  HEALTHY: { label: 'Healthy', cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/20' },
  WARNING: { label: 'Warning', cls: 'bg-amber-500/15 text-amber-400 border-amber-500/20' },
  CRITICAL: { label: 'Critical', cls: 'bg-red-500/15 text-red-400 border-red-500/20' },
  UNKNOWN: { label: 'Unknown', cls: 'bg-zinc-700/40 text-zinc-400 border-zinc-700/40' },
  DISABLED: { label: 'Disabled', cls: 'bg-zinc-700/40 text-zinc-400 border-zinc-700/40' },
}

const ACCOUNT_STATUS_CONFIG: Record<DeliveryProviderAccountStatus, { label: string; cls: string }> = {
  ACTIVE: { label: 'Active', cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/20' },
  DISABLED: { label: 'Disabled', cls: 'bg-zinc-700/40 text-zinc-400 border-zinc-700/40' },
  COOLDOWN: { label: 'Cooldown', cls: 'bg-orange-500/15 text-orange-400 border-orange-500/20' },
  ERROR: { label: 'Error', cls: 'bg-red-500/15 text-red-400 border-red-500/20' },
  MAINTENANCE: { label: 'Maintenance', cls: 'bg-amber-500/15 text-amber-400 border-amber-500/20' },
}

const SESSION_STATUS_CONFIG: Record<DeliveryProviderSessionStatus, { label: string; cls: string }> = {
  NOT_CONFIGURED: { label: 'Not Configured', cls: 'bg-zinc-700/40 text-zinc-400 border-zinc-700/40' },
  CONFIGURED: { label: 'Configured', cls: 'bg-sky-500/15 text-sky-400 border-sky-500/20' },
  CONNECTED: { label: 'Connected', cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/20' },
  DISCONNECTED: { label: 'Disconnected', cls: 'bg-amber-500/15 text-amber-400 border-amber-500/20' },
  EXPIRED: { label: 'Expired', cls: 'bg-red-500/15 text-red-400 border-red-500/20' },
  ERROR: { label: 'Error', cls: 'bg-red-500/15 text-red-400 border-red-500/20' },
}

function StatusPill({ label, cls }: { label: string; cls: string }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border leading-none whitespace-nowrap ${cls}`}>
      {label}
    </span>
  )
}

function BoolPill({ value, trueLabel = 'Yes', falseLabel = 'No' }: { value: boolean; trueLabel?: string; falseLabel?: string }) {
  return value
    ? <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400"><CheckCircle2 size={11} />{trueLabel}</span>
    : <span className="inline-flex items-center gap-1 text-[11px] text-zinc-600"><XCircle size={11} />{falseLabel}</span>
}

// ─── Session Flyout ────────────────────────────────────────────────────────────

function SessionFlyout({ accountId }: { accountId: string }) {
  const [session, setSession] = useState<DeliveryAccountSession | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState(false)

  const load = async () => {
    if (session) { setOpen(o => !o); return }
    setLoading(true)
    setError(null)
    try {
      const data = await adminDeliveryApi.getDeliveryAccountSession(accountId)
      setSession(data)
      setOpen(true)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load session')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <button
        onClick={load}
        className="inline-flex items-center gap-1 text-xs text-sky-400 hover:text-sky-300 transition-colors"
        disabled={loading}
      >
        {loading ? <Loader2 size={11} className="animate-spin" /> : open ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
        Session
      </button>
      {error && <p className="text-[11px] text-red-400 mt-1">{error}</p>}
      {open && session && (
        <div className="mt-2 p-3 rounded-lg bg-zinc-800/60 border border-zinc-700/50 text-[11px] space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="text-zinc-500 w-28">Session Status</span>
            <StatusPill
              {...(SESSION_STATUS_CONFIG[session.sessionStatus as DeliveryProviderSessionStatus] ?? { label: session.sessionStatus, cls: 'bg-zinc-700/40 text-zinc-400 border-zinc-700/40' })}
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-zinc-500 w-28">Health</span>
            <StatusPill
              {...(HEALTH_CONFIG[session.health] ?? { label: session.health, cls: 'bg-zinc-700/40 text-zinc-400 border-zinc-700/40' })}
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-zinc-500 w-28">Cooldown Active</span>
            <BoolPill value={session.cooldownActive} trueLabel="Yes" falseLabel="No" />
          </div>
          {session.cooldownUntil && (
            <div className="flex items-center gap-2">
              <span className="text-zinc-500 w-28">Cooldown Until</span>
              <span className="text-zinc-300 font-mono">{fmtDateTime(session.cooldownUntil)}</span>
            </div>
          )}
          <div className="flex items-center gap-2">
            <span className="text-zinc-500 w-28">Real Sessions</span>
            <BoolPill value={session.capabilities.realSessionSupported} />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-zinc-500 w-28">Real Delivery</span>
            <BoolPill value={session.capabilities.realDeliverySupported} />
          </div>
          {session.lastErrorCode && (
            <div className="flex items-start gap-2">
              <span className="text-zinc-500 w-28 flex-shrink-0">Last Error</span>
              <span className="text-red-300 font-mono break-all">{session.lastErrorCode}: {session.lastErrorMessage}</span>
            </div>
          )}
          <p className="text-zinc-600 pt-1 border-t border-zinc-700/50">{session.message}</p>
        </div>
      )}
    </div>
  )
}

// ─── Provider Card ─────────────────────────────────────────────────────────────

function ProviderCard({ provider }: { provider: DeliveryProvider }) {
  const hCfg = HEALTH_CONFIG[provider.health.status] ?? { label: provider.health.status, cls: 'bg-zinc-700/40 text-zinc-400 border-zinc-700/40' }
  return (
    <Card className="border-zinc-800 bg-zinc-900">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-primary/15 flex items-center justify-center">
              <Cpu size={16} className="text-primary" />
            </div>
            <div>
              <p className="text-sm font-semibold text-zinc-200">{provider.name}</p>
              <p className="text-[11px] text-zinc-600 font-mono">{provider.type}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <StatusPill {...hCfg} />
            {!provider.enabled && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border bg-zinc-700/40 text-zinc-400 border-zinc-700/40">
                Disabled
              </span>
            )}
            {provider.isDefault && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border bg-sky-500/15 text-sky-400 border-sky-500/20">
                Default
              </span>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px]">
        <div>
          <p className="text-zinc-600 mb-1">Version</p>
          <p className="text-zinc-300 font-mono">{provider.version}</p>
        </div>
        <div>
          <p className="text-zinc-600 mb-1">Stars</p>
          <BoolPill value={provider.capabilities.supportsStars} />
        </div>
        <div>
          <p className="text-zinc-600 mb-1">Premium</p>
          <BoolPill value={provider.capabilities.supportsPremium} />
        </div>
        <div>
          <p className="text-zinc-600 mb-1">Rate Limit/min</p>
          <p className="text-zinc-300 font-mono">{provider.capabilities.rateLimitPerMinute ?? '—'}</p>
        </div>
        {provider.capabilities.maxStarsPerDelivery !== null && (
          <div>
            <p className="text-zinc-600 mb-1">Max Stars/delivery</p>
            <p className="text-zinc-300 font-mono">{provider.capabilities.maxStarsPerDelivery?.toLocaleString()}</p>
          </div>
        )}
        {provider.health.latencyMs !== undefined && (
          <div>
            <p className="text-zinc-600 mb-1">Latency</p>
            <p className="text-zinc-300 font-mono">{provider.health.latencyMs}ms</p>
          </div>
        )}
        {provider.health.message && (
          <div className="col-span-2 sm:col-span-4">
            <p className="text-zinc-600 mb-1">Health Message</p>
            <p className="text-zinc-400">{provider.health.message}</p>
          </div>
        )}
        <div className="col-span-2 sm:col-span-4">
          <p className="text-zinc-600 mb-1">Last Checked</p>
          <p className="text-zinc-400">{fmtTimeAgo(provider.health.checkedAt)}</p>
        </div>
      </CardContent>
    </Card>
  )
}

// ─── Accounts Table ────────────────────────────────────────────────────────────

function AccountsTable({ accounts, loading }: { accounts: DeliveryProviderAccount[]; loading: boolean }) {
  return (
    <Card className="border-zinc-800 bg-zinc-900">
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Users size={15} className="text-zinc-400" />
          Provider Accounts
          {!loading && (
            <span className="ml-1 text-xs font-normal text-zinc-600">({accounts.length})</span>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {loading ? (
          <div className="p-8 flex items-center justify-center">
            <Loader2 size={20} className="animate-spin text-zinc-600" />
          </div>
        ) : accounts.length === 0 ? (
          <div className="p-10 text-center">
            <Users size={28} className="mx-auto mb-3 text-zinc-700" />
            <p className="text-sm text-zinc-500">No provider accounts found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-800">
                  <th className="px-4 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wide">Account</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wide">Provider</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wide">Status</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wide">Session</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wide">Health</th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-zinc-500 uppercase tracking-wide">Stars</th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-zinc-500 uppercase tracking-wide">Premium</th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-zinc-500 uppercase tracking-wide">Priority</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wide">Inventory Account</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wide">Session Info</th>
                </tr>
              </thead>
              <tbody>
                {accounts.map((acc) => {
                  const statusCfg = ACCOUNT_STATUS_CONFIG[acc.status] ?? { label: acc.status, cls: 'bg-zinc-700/40 text-zinc-400 border-zinc-700/40' }
                  const sessionCfg = SESSION_STATUS_CONFIG[acc.sessionStatus] ?? { label: acc.sessionStatus, cls: 'bg-zinc-700/40 text-zinc-400 border-zinc-700/40' }
                  const healthCfg = HEALTH_CONFIG[acc.health] ?? { label: acc.health, cls: 'bg-zinc-700/40 text-zinc-400 border-zinc-700/40' }
                  return (
                    <tr key={acc.id} className="border-b border-zinc-800/60 hover:bg-zinc-800/30 transition-colors">
                      <td className="px-4 py-3">
                        <p className="font-medium text-zinc-200">{acc.displayName}</p>
                        <p className="text-[11px] text-zinc-600 font-mono truncate max-w-[120px]">{acc.id}</p>
                        {acc.isDefault && (
                          <span className="text-[10px] text-sky-400">Default</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs font-mono text-zinc-400">{acc.providerType}</span>
                      </td>
                      <td className="px-4 py-3">
                        <StatusPill {...statusCfg} />
                        {acc.cooldownUntil && (
                          <div className="flex items-center gap-1 mt-1 text-[10px] text-orange-400">
                            <Clock size={9} />
                            {fmtTimeAgo(acc.cooldownUntil)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <StatusPill {...sessionCfg} />
                      </td>
                      <td className="px-4 py-3">
                        <StatusPill {...healthCfg} />
                      </td>
                      <td className="px-4 py-3 text-center">
                        <BoolPill value={acc.supportsStars} trueLabel="" falseLabel="" />
                      </td>
                      <td className="px-4 py-3 text-center">
                        <BoolPill value={acc.supportsPremium} trueLabel="" falseLabel="" />
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="text-xs font-mono text-zinc-400">{acc.priority}</span>
                      </td>
                      <td className="px-4 py-3">
                        {acc.inventoryAccount ? (
                          <div>
                            <p className="text-xs text-zinc-300">{acc.inventoryAccount.name}</p>
                            <p className="text-[11px] text-zinc-600">
                              <span className="text-emerald-400 font-mono">{acc.inventoryAccount.availableStars.toLocaleString()}</span>
                              <span className="mx-1 text-zinc-700">avail</span>
                            </p>
                          </div>
                        ) : (
                          <span className="text-zinc-700 text-xs">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <SessionFlyout accountId={acc.id} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

// ─── Main Page ─────────────────────────────────────────────────────────────────

export function AdminDeliveryProvidersPage() {
  const [providers, setProviders] = useState<DeliveryProvider[]>([])
  const [accounts, setAccounts] = useState<DeliveryProviderAccount[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const [pRes, aRes] = await Promise.allSettled([
        adminDeliveryApi.getDeliveryProviders(),
        adminDeliveryApi.getDeliveryAccounts({ limit: 100 }),
      ])
      if (pRes.status === 'fulfilled') setProviders(pRes.value)
      if (aRes.status === 'fulfilled') setAccounts(aRes.value.items ?? [])
      if (pRes.status === 'rejected' && aRes.status === 'rejected') {
        setError(pRes.reason instanceof Error ? pRes.reason.message : 'Failed to load')
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  return (
    <div className="p-6">
      <AdminPageHeader
        title="Providers & Accounts"
        description="Delivery provider types, capabilities, and provider account sessions"
        actions={<AdminRefreshButton onClick={load} loading={loading} />}
      />

      {error && !loading && (
        <AdminErrorState message={error} onRetry={load} className="mb-6" />
      )}

      {/* Provider Cards */}
      {loading && providers.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          {[0, 1].map((i) => (
            <Card key={i} className="border-zinc-800 bg-zinc-900 p-5">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-9 h-9 rounded-lg bg-zinc-800 animate-pulse" />
                <div className="space-y-2">
                  <div className="h-4 w-24 bg-zinc-800 rounded animate-pulse" />
                  <div className="h-3 w-16 bg-zinc-800 rounded animate-pulse" />
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : providers.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          {providers.map((p) => (
            <ProviderCard key={p.type} provider={p} />
          ))}
        </div>
      ) : null}

      {/* Provider Accounts Table */}
      <AccountsTable accounts={accounts} loading={loading} />
    </div>
  )
}
