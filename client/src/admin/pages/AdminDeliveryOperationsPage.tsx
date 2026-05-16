import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Truck,
  Users,
  Route,
  CheckCircle2,
  Shield,
  AlertTriangle,
  ArrowRight,
  Loader2,
} from 'lucide-react'
import { AdminPageHeader } from '../components/AdminPageHeader'
import { AdminRefreshButton } from '../components/AdminRefreshButton'
import { AdminStatCard } from '../components/AdminStatCard'
import { AdminErrorState } from '../components/AdminErrorState'
import { Card, CardContent } from '@/components/ui/card'
import {
  adminDeliveryApi,
  type DeliveryRoutingSummary,
  type ConfirmationsSummary,
  type SafetySummary,
} from '../api/admin-delivery.api'

// ─── Overview Card ─────────────────────────────────────────────────────────────

interface OverviewCardProps {
  to: string
  icon: React.ReactNode
  title: string
  description: string
  badge?: React.ReactNode
}

function OverviewCard({ to, icon, title, description, badge }: OverviewCardProps) {
  return (
    <Link to={to}>
      <Card className="border-zinc-800 bg-zinc-900 hover:bg-zinc-800/60 transition-colors cursor-pointer group h-full">
        <CardContent className="p-5">
          <div className="flex items-start justify-between mb-3">
            <div className="w-10 h-10 rounded-xl bg-primary/15 flex items-center justify-center text-primary">
              {icon}
            </div>
            {badge}
          </div>
          <h3 className="text-sm font-semibold text-zinc-200 mb-1">{title}</h3>
          <p className="text-xs text-zinc-500 mb-3">{description}</p>
          <div className="flex items-center gap-1 text-xs text-primary font-medium group-hover:gap-2 transition-all">
            Open <ArrowRight size={12} />
          </div>
        </CardContent>
      </Card>
    </Link>
  )
}

function AlertBadge({ count, label }: { count: number; label: string }) {
  if (count === 0) return null
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-500/20 text-red-400 border border-red-500/30 whitespace-nowrap">
      <AlertTriangle size={9} />
      {count} {label}
    </span>
  )
}

// ─── Main Page ─────────────────────────────────────────────────────────────────

export function AdminDeliveryOperationsPage() {
  const [routingSummary, setRoutingSummary] = useState<DeliveryRoutingSummary | null>(null)
  const [confirmationsSummary, setConfirmationsSummary] = useState<ConfirmationsSummary | null>(null)
  const [safetySummary, setSafetySummary] = useState<SafetySummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const [routing, confirmations, safety] = await Promise.allSettled([
        adminDeliveryApi.getDeliveryRoutingSummary(),
        adminDeliveryApi.getDeliveryConfirmationSummary(),
        adminDeliveryApi.getDeliverySafetySummary(),
      ])
      if (routing.status === 'fulfilled') setRoutingSummary(routing.value)
      if (confirmations.status === 'fulfilled') setConfirmationsSummary(confirmations.value)
      if (safety.status === 'fulfilled') setSafetySummary(safety.value)

      if (routing.status === 'rejected' && confirmations.status === 'rejected' && safety.status === 'rejected') {
        setError('Failed to load delivery operations data')
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const blockedAccounts = (safetySummary?.CIRCUIT_OPEN ?? 0) + (safetySummary?.BLOCKED ?? 0)
  const pendingConfirmations = confirmationsSummary?.pendingConfirmations ?? 0
  const mismatches = confirmationsSummary?.mismatches ?? 0

  return (
    <div className="p-6">
      <AdminPageHeader
        title="Delivery Operations"
        description="Operational visibility for provider accounts, routing, confirmations, and safety"
        actions={<AdminRefreshButton onClick={load} loading={loading} />}
      />

      {error && !loading && (
        <AdminErrorState message={error} onRetry={load} className="mb-6" />
      )}

      {/* Summary Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 mb-8">
        <AdminStatCard
          title="Provider Accounts"
          value={loading ? '…' : (routingSummary?.totalProviderAccounts ?? '—')}
          icon={<Users size={15} />}
          color="info"
          loading={loading}
        />
        <AdminStatCard
          title="Routable"
          value={loading ? '…' : (routingSummary?.routableAccountsCount ?? '—')}
          icon={<Route size={15} />}
          color="success"
          loading={loading}
        />
        <AdminStatCard
          title="Blocked"
          value={loading ? '…' : blockedAccounts}
          icon={<Shield size={15} />}
          color={blockedAccounts > 0 ? 'danger' : 'default'}
          loading={loading}
        />
        <AdminStatCard
          title="Pending Confirmations"
          value={loading ? '…' : pendingConfirmations}
          icon={<CheckCircle2 size={15} />}
          color={pendingConfirmations > 0 ? 'warning' : 'default'}
          loading={loading}
        />
        <AdminStatCard
          title="Mismatches"
          value={loading ? '…' : mismatches}
          icon={<AlertTriangle size={15} />}
          color={mismatches > 0 ? 'danger' : 'default'}
          loading={loading}
        />
      </div>

      {/* Routing Warnings */}
      {routingSummary && routingSummary.warnings.length > 0 && (
        <div className="mb-6 p-4 rounded-xl border border-amber-500/20 bg-amber-500/10">
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle size={14} className="text-amber-400" />
            <span className="text-sm font-semibold text-amber-400">Routing Warnings</span>
          </div>
          <ul className="space-y-1">
            {routingSummary.warnings.map((w, i) => (
              <li key={i} className="text-xs text-amber-300">{w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Section Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <OverviewCard
          to="/admin/delivery/providers"
          icon={<Users size={18} />}
          title="Providers & Accounts"
          description="View delivery provider types, capabilities, and provider account status."
          badge={
            loading
              ? <Loader2 size={12} className="animate-spin text-zinc-600" />
              : routingSummary
                ? <span className="text-[10px] text-zinc-500">{routingSummary.totalProviderAccounts} accounts</span>
                : null
          }
        />

        <OverviewCard
          to="/admin/delivery/routing"
          icon={<Route size={18} />}
          title="Routing Diagnostics"
          description="Inspect routing decisions, test route plans, and view provider selection logic."
          badge={
            !loading && routingSummary && routingSummary.warnings.length > 0
              ? <AlertBadge count={routingSummary.warnings.length} label="warnings" />
              : undefined
          }
        />

        <OverviewCard
          to="/admin/delivery/confirmations"
          icon={<CheckCircle2 size={18} />}
          title="Delivery Confirmations"
          description="Track delivery confirmations, reconciliation status, and provider responses."
          badge={
            !loading && pendingConfirmations > 0
              ? <AlertBadge count={pendingConfirmations} label="pending" />
              : undefined
          }
        />

        <OverviewCard
          to="/admin/delivery/safety"
          icon={<Shield size={18} />}
          title="Safety Dashboard"
          description="Monitor circuit breakers, cooldowns, failure counts, and rate limits per provider account."
          badge={
            !loading && blockedAccounts > 0
              ? <AlertBadge count={blockedAccounts} label="blocked" />
              : undefined
          }
        />

        <OverviewCard
          to="/admin/delivery/health"
          icon={<Truck size={18} />}
          title="Delivery Health"
          description="Provider health status, latency, and capability overview."
        />

        <OverviewCard
          to="/admin/inventory"
          icon={<AlertTriangle size={18} />}
          title="Inventory & Alerts"
          description="View inventory accounts, low balance alerts, and stars ledger."
          badge={undefined}
        />
      </div>

      {/* Safety Status Mini-Grid */}
      {safetySummary && !loading && (
        <div className="mt-8">
          <h2 className="text-sm font-semibold text-zinc-400 uppercase tracking-wide mb-3">Safety Status Breakdown</h2>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
            {(
              [
                { key: 'HEALTHY', label: 'Healthy', cls: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' },
                { key: 'WARNING', label: 'Warning', cls: 'bg-amber-500/10 text-amber-400 border-amber-500/20' },
                { key: 'COOLDOWN', label: 'Cooldown', cls: 'bg-orange-500/10 text-orange-400 border-orange-500/20' },
                { key: 'CIRCUIT_OPEN', label: 'Circuit Open', cls: 'bg-red-500/10 text-red-400 border-red-500/20' },
                { key: 'BLOCKED', label: 'Blocked', cls: 'bg-rose-500/10 text-rose-400 border-rose-500/20' },
              ] as const
            ).map(({ key, label, cls }) => (
              <div key={key} className={`rounded-xl border p-3 text-center ${cls}`}>
                <p className="text-2xl font-bold tabular-nums">{safetySummary[key]}</p>
                <p className="text-[11px] mt-1 opacity-80">{label}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
