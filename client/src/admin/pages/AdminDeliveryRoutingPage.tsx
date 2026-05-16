import { useEffect, useState } from 'react'
import {
  Route,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Loader2,
  Play,
  Star,
  Crown,
} from 'lucide-react'
import { AdminPageHeader } from '../components/AdminPageHeader'
import { AdminRefreshButton } from '../components/AdminRefreshButton'
import { AdminErrorState } from '../components/AdminErrorState'
import { AdminStatCard } from '../components/AdminStatCard'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  adminDeliveryApi,
  type DeliveryRoutingSummary,
  type RoutingProviderView,
  type DeliveryRoutePlan,
  type RouteStatus,
} from '../api/admin-delivery.api'

// ─── Route Status Badge ────────────────────────────────────────────────────────

const ROUTE_STATUS_CONFIG: Record<RouteStatus, { label: string; cls: string; icon: React.ReactNode }> = {
  READY: {
    label: 'Ready',
    cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/20',
    icon: <CheckCircle2 size={14} />,
  },
  WARNING: {
    label: 'Warning',
    cls: 'bg-amber-500/15 text-amber-400 border-amber-500/20',
    icon: <AlertTriangle size={14} />,
  },
  BLOCKED: {
    label: 'Blocked',
    cls: 'bg-red-500/15 text-red-400 border-red-500/20',
    icon: <XCircle size={14} />,
  },
  NO_ROUTE: {
    label: 'No Route',
    cls: 'bg-rose-500/15 text-rose-400 border-rose-500/20',
    icon: <XCircle size={14} />,
  },
}

function RouteStatusBadge({ status }: { status: RouteStatus }) {
  const cfg = ROUTE_STATUS_CONFIG[status] ?? { label: status, cls: 'bg-zinc-700/40 text-zinc-400 border-zinc-700/40', icon: null }
  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-semibold border ${cfg.cls}`}>
      {cfg.icon}
      {cfg.label}
    </span>
  )
}

// ─── Test Route Panel ──────────────────────────────────────────────────────────

function TestRoutePanel() {
  const [quantity, setQuantity] = useState('100')
  const [productType, setProductType] = useState('TELEGRAM_STARS')
  const [preferredInventoryAccountId, setPreferredInventoryAccountId] = useState('')
  const [preferredProviderAccountId, setPreferredProviderAccountId] = useState('')
  const [result, setResult] = useState<DeliveryRoutePlan | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleTest = async () => {
    const qty = parseInt(quantity, 10)
    if (isNaN(qty) || qty <= 0) {
      setError('Quantity must be a positive number')
      return
    }
    setLoading(true)
    setError(null)
    setResult(null)
    try {
      const plan = await adminDeliveryApi.testDeliveryRoute({
        quantity: qty,
        productType: productType || undefined,
        preferredInventoryAccountId: preferredInventoryAccountId.trim() || undefined,
        preferredProviderAccountId: preferredProviderAccountId.trim() || undefined,
      })
      setResult(plan)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Route test failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card className="border-zinc-800 bg-zinc-900 mb-6">
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Play size={15} className="text-zinc-400" />
          Test Route Plan
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
          <div className="space-y-1.5">
            <Label htmlFor="rt-qty">Quantity</Label>
            <Input
              id="rt-qty"
              type="number"
              min="1"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              disabled={loading}
              placeholder="100"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rt-type">Product Type</Label>
            <select
              id="rt-type"
              value={productType}
              onChange={(e) => setProductType(e.target.value)}
              disabled={loading}
              className="w-full h-9 rounded-md border border-zinc-700 bg-zinc-800 px-3 text-sm text-zinc-200 focus:outline-none focus:ring-1 focus:ring-primary"
            >
              <option value="TELEGRAM_STARS">Telegram Stars</option>
              <option value="TELEGRAM_PREMIUM">Telegram Premium</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rt-inv">Preferred Inventory Account ID</Label>
            <Input
              id="rt-inv"
              value={preferredInventoryAccountId}
              onChange={(e) => setPreferredInventoryAccountId(e.target.value)}
              disabled={loading}
              placeholder="Optional"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rt-prov">Preferred Provider Account ID</Label>
            <Input
              id="rt-prov"
              value={preferredProviderAccountId}
              onChange={(e) => setPreferredProviderAccountId(e.target.value)}
              disabled={loading}
              placeholder="Optional"
            />
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-300 mb-4">
            <AlertTriangle size={12} className="flex-shrink-0" />
            {error}
          </div>
        )}

        <Button onClick={handleTest} disabled={loading} size="sm">
          {loading ? (
            <><Loader2 size={13} className="animate-spin" /> Testing…</>
          ) : (
            <><Play size={13} /> Test Route</>
          )}
        </Button>

        {result && (
          <div className="mt-5 space-y-4">
            <div className="flex items-center gap-3">
              <RouteStatusBadge status={result.routeStatus} />
              <span className="text-sm text-zinc-400">{result.reason}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {result.inventoryAccount && (
                <div className="p-3 rounded-lg bg-zinc-800/60 border border-zinc-700/50">
                  <p className="text-[11px] text-zinc-500 mb-1.5 uppercase tracking-wide">Inventory Account</p>
                  <p className="text-xs font-mono text-zinc-300">{result.inventoryAccount.id}</p>
                  <p className="text-xs text-emerald-400 font-mono mt-1">{result.inventoryAccount.availableStars.toLocaleString()} available</p>
                </div>
              )}
              {result.providerAccount && (
                <div className="p-3 rounded-lg bg-zinc-800/60 border border-zinc-700/50">
                  <p className="text-[11px] text-zinc-500 mb-1.5 uppercase tracking-wide">Provider Account</p>
                  <p className="text-xs font-medium text-zinc-200">{result.providerAccount.displayName}</p>
                  <p className="text-[11px] font-mono text-zinc-500">{result.providerAccount.providerType} · Priority {result.providerAccount.priority}</p>
                </div>
              )}
              {result.deliveryProvider && (
                <div className="p-3 rounded-lg bg-zinc-800/60 border border-zinc-700/50">
                  <p className="text-[11px] text-zinc-500 mb-1.5 uppercase tracking-wide">Delivery Provider</p>
                  <p className="text-xs font-mono text-zinc-200">{result.deliveryProvider.type}</p>
                  <p className="text-[11px] text-zinc-500 mt-1">Health: {result.deliveryProvider.health}</p>
                </div>
              )}
            </div>

            {result.warnings && result.warnings.length > 0 && (
              <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
                <p className="text-[11px] font-semibold text-amber-400 mb-2 uppercase tracking-wide">Warnings</p>
                <ul className="space-y-1">
                  {result.warnings.map((w, i) => (
                    <li key={i} className="text-xs text-amber-300 flex items-start gap-1.5">
                      <AlertTriangle size={10} className="mt-0.5 flex-shrink-0" />
                      {w}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {result.exclusions && result.exclusions.length > 0 && (
              <div className="p-3 rounded-lg bg-zinc-800/60 border border-zinc-700/50">
                <p className="text-[11px] font-semibold text-zinc-500 mb-2 uppercase tracking-wide">Exclusions ({result.exclusions.length})</p>
                <ul className="space-y-1">
                  {result.exclusions.map((ex, i) => (
                    <li key={i} className="text-xs text-zinc-400 flex items-start gap-1.5">
                      <XCircle size={10} className="mt-0.5 flex-shrink-0 text-zinc-600" />
                      <span>
                        {ex.providerAccountId ?? ex.accountId ?? 'account'}
                        <span className="mx-1 text-zinc-600">·</span>
                        {ex.reason}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

// ─── Routing Providers Table ───────────────────────────────────────────────────

function RoutingProvidersTable({
  providers,
  loading,
}: {
  providers: RoutingProviderView[]
  loading: boolean
}) {
  return (
    <Card className="border-zinc-800 bg-zinc-900">
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Route size={15} className="text-zinc-400" />
          Routing Provider Views
          {!loading && (
            <span className="ml-1 text-xs font-normal text-zinc-600">({providers.length})</span>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {loading ? (
          <div className="p-8 flex items-center justify-center">
            <Loader2 size={20} className="animate-spin text-zinc-600" />
          </div>
        ) : providers.length === 0 ? (
          <div className="p-10 text-center">
            <Route size={28} className="mx-auto mb-3 text-zinc-700" />
            <p className="text-sm text-zinc-500">No routing providers found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-800">
                  <th className="px-4 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wide">Provider Account</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wide">Status</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wide">Provider Health</th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-zinc-500 uppercase tracking-wide">Priority</th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-zinc-500 uppercase tracking-wide">Stars</th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-zinc-500 uppercase tracking-wide">Premium</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wide">Inventory Account</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wide">Available Stars</th>
                </tr>
              </thead>
              <tbody>
                {providers.map((row, i) => {
                  const pa = row.providerAccount
                  const ia = row.inventoryAccount
                  const dp = row.deliveryProvider
                  const isBlocked = ['DISABLED', 'COOLDOWN', 'ERROR', 'MAINTENANCE'].includes(pa.status)
                  return (
                    <tr key={i} className="border-b border-zinc-800/60 hover:bg-zinc-800/30 transition-colors">
                      <td className="px-4 py-3">
                        <p className="font-medium text-zinc-200">{pa.displayName}</p>
                        <p className="text-[11px] text-zinc-600 font-mono">{pa.providerType}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${isBlocked ? 'bg-red-500/15 text-red-400 border-red-500/20' : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/20'}`}>
                          {pa.status}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${dp.health === 'HEALTHY' ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/20' : dp.health === 'WARNING' ? 'bg-amber-500/15 text-amber-400 border-amber-500/20' : 'bg-red-500/15 text-red-400 border-red-500/20'}`}>
                          {dp.health}
                        </span>
                        {!dp.registered && (
                          <span className="ml-1.5 text-[10px] text-zinc-600">unregistered</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="text-xs font-mono text-zinc-400">{pa.priority}</span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        {pa.supportsStars
                          ? <Star size={13} className="mx-auto text-amber-400" />
                          : <XCircle size={13} className="mx-auto text-zinc-700" />}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {pa.supportsPremium
                          ? <Crown size={13} className="mx-auto text-violet-400" />
                          : <XCircle size={13} className="mx-auto text-zinc-700" />}
                      </td>
                      <td className="px-4 py-3">
                        {ia ? (
                          <p className="text-xs text-zinc-300">{ia.name}</p>
                        ) : (
                          <span className="text-zinc-700 text-xs">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {ia ? (
                          <span className="text-xs font-mono text-emerald-400">{ia.availableStars.toLocaleString()}</span>
                        ) : (
                          <span className="text-zinc-700 text-xs">—</span>
                        )}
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

export function AdminDeliveryRoutingPage() {
  const [summary, setSummary] = useState<DeliveryRoutingSummary | null>(null)
  const [providers, setProviders] = useState<RoutingProviderView[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const [sRes, pRes] = await Promise.allSettled([
        adminDeliveryApi.getDeliveryRoutingSummary(),
        adminDeliveryApi.getDeliveryRoutingProviders(),
      ])
      if (sRes.status === 'fulfilled') setSummary(sRes.value)
      if (pRes.status === 'fulfilled') setProviders(pRes.value)
      if (sRes.status === 'rejected' && pRes.status === 'rejected') {
        setError(sRes.reason instanceof Error ? sRes.reason.message : 'Failed to load routing data')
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
        title="Routing Diagnostics"
        description="Delivery route planning, provider selection, and routing health"
        actions={<AdminRefreshButton onClick={load} loading={loading} />}
      />

      {error && !loading && (
        <AdminErrorState message={error} onRetry={load} className="mb-6" />
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
        <AdminStatCard
          title="Total Provider Accounts"
          value={loading ? '…' : (summary?.totalProviderAccounts ?? '—')}
          icon={<Route size={15} />}
          color="info"
          loading={loading}
        />
        <AdminStatCard
          title="Active"
          value={loading ? '…' : (summary?.activeProviderAccounts ?? '—')}
          icon={<CheckCircle2 size={15} />}
          color="success"
          loading={loading}
        />
        <AdminStatCard
          title="Blocked"
          value={loading ? '…' : (summary?.blockedProviderAccounts ?? '—')}
          icon={<XCircle size={15} />}
          color={(summary?.blockedProviderAccounts ?? 0) > 0 ? 'danger' : 'default'}
          loading={loading}
        />
        <AdminStatCard
          title="Routable"
          value={loading ? '…' : (summary?.routableAccountsCount ?? '—')}
          icon={<CheckCircle2 size={15} />}
          color="success"
          loading={loading}
        />
      </div>

      {/* Routing warnings */}
      {summary && summary.warnings.length > 0 && (
        <div className="mb-6 p-4 rounded-xl border border-amber-500/20 bg-amber-500/10">
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle size={14} className="text-amber-400" />
            <span className="text-sm font-semibold text-amber-400">Routing Warnings ({summary.warnings.length})</span>
          </div>
          <ul className="space-y-1">
            {summary.warnings.map((w, i) => (
              <li key={i} className="text-xs text-amber-300">{w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Test Panel */}
      <TestRoutePanel />

      {/* Providers Table */}
      <RoutingProvidersTable providers={providers} loading={loading} />
    </div>
  )
}
