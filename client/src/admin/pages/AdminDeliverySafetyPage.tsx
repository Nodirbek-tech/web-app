import { useEffect, useState } from 'react'
import {
  Shield,
  AlertTriangle,
  Loader2,
  RotateCcw,
  Clock,
  Zap,
  ZapOff,
  CheckCircle2,
} from 'lucide-react'
import { AdminPageHeader } from '../components/AdminPageHeader'
import { AdminRefreshButton } from '../components/AdminRefreshButton'
import { AdminErrorState } from '../components/AdminErrorState'
import { AdminStatCard } from '../components/AdminStatCard'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import { fmtDateTime, fmtTimeAgo } from '../utils/admin-formatters'
import {
  adminDeliveryApi,
  type DeliverySafetyState,
  type SafetySummary,
  type DeliverySafetyStatus,
} from '../api/admin-delivery.api'
import { toast } from 'sonner'

// ─── Safety Status Config ──────────────────────────────────────────────────────

const SAFETY_STATUS_CONFIG: Record<DeliverySafetyStatus, { label: string; cls: string }> = {
  HEALTHY: { label: 'Healthy', cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/20' },
  WARNING: { label: 'Warning', cls: 'bg-amber-500/15 text-amber-400 border-amber-500/20' },
  COOLDOWN: { label: 'Cooldown', cls: 'bg-orange-500/15 text-orange-400 border-orange-500/20' },
  CIRCUIT_OPEN: { label: 'Circuit Open', cls: 'bg-red-500/15 text-red-400 border-red-500/20' },
  BLOCKED: { label: 'Blocked', cls: 'bg-rose-500/15 text-rose-400 border-rose-500/20' },
}

function SafetyStatusPill({ status }: { status: string }) {
  const cfg = SAFETY_STATUS_CONFIG[status as DeliverySafetyStatus] ?? {
    label: status,
    cls: 'bg-zinc-700/40 text-zinc-400 border-zinc-700/40',
  }
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border leading-none whitespace-nowrap ${cfg.cls}`}>
      {cfg.label}
    </span>
  )
}

// ─── Confirmation Modal ────────────────────────────────────────────────────────

type SafetyAction = 'cooldown' | 'reset' | 'simulate_failure' | 'simulate_success'

const ACTION_CONFIG: Record<SafetyAction, { title: string; description: string; confirmLabel: string; variant: 'default' | 'destructive' }> = {
  cooldown: {
    title: 'Trigger Cooldown',
    description: 'This will force a cooldown period on the provider account. It will be temporarily excluded from routing until the cooldown expires.',
    confirmLabel: 'Trigger Cooldown',
    variant: 'default',
  },
  reset: {
    title: 'Reset Safety State',
    description: 'This will reset all failure counts, consecutive failures, and circuit breaker state to zero. The provider will be restored to HEALTHY status. Only reset when you have verified the provider is actually healthy.',
    confirmLabel: 'Confirm Reset',
    variant: 'destructive',
  },
  simulate_failure: {
    title: 'Simulate Failure (Admin Test)',
    description: 'This will record a simulated failure event on the provider account, incrementing failure counts. Use only for testing safety thresholds in a controlled environment.',
    confirmLabel: 'Simulate Failure',
    variant: 'default',
  },
  simulate_success: {
    title: 'Simulate Success (Admin Test)',
    description: 'This will record a simulated success event on the provider account, incrementing success counts. Use only for testing safety recovery in a controlled environment.',
    confirmLabel: 'Simulate Success',
    variant: 'default',
  },
}

interface SafetyActionModalProps {
  state: DeliverySafetyState | null
  action: SafetyAction | null
  open: boolean
  onClose: () => void
  onSuccess: () => void
}

function SafetyActionModal({ state, action, open, onClose, onSuccess }: SafetyActionModalProps) {
  const [loading, setLoading] = useState(false)

  const cfg = action ? ACTION_CONFIG[action] : null

  const handleConfirm = async () => {
    if (!state || !action) return
    setLoading(true)
    try {
      switch (action) {
        case 'cooldown':
          await adminDeliveryApi.triggerProviderCooldown(state.providerAccountId)
          toast.success('Cooldown triggered')
          break
        case 'reset':
          await adminDeliveryApi.resetProviderSafety(state.providerAccountId)
          toast.success('Safety state reset')
          break
        case 'simulate_failure':
          await adminDeliveryApi.simulateProviderFailure(state.providerAccountId)
          toast.success('Failure simulated')
          break
        case 'simulate_success':
          await adminDeliveryApi.simulateProviderSuccess(state.providerAccountId)
          toast.success('Success simulated')
          break
      }
      onClose()
      onSuccess()
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Action failed')
    } finally {
      setLoading(false)
    }
  }

  if (!cfg || !state) return null

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Shield size={16} className="text-primary" />
            {cfg.title}
          </DialogTitle>
          <DialogDescription>{cfg.description}</DialogDescription>
        </DialogHeader>
        <div className="py-2">
          <div className="p-3 rounded-lg bg-zinc-800/60 border border-zinc-700/50 text-xs space-y-1.5">
            <p><span className="text-zinc-500">Account</span> <span className="text-zinc-200 font-medium">{state.providerAccount.displayName}</span></p>
            <p><span className="text-zinc-500">Type</span> <span className="text-zinc-400 font-mono">{state.providerAccount.providerType}</span></p>
            <p><span className="text-zinc-500">Status</span> <SafetyStatusPill status={state.safetyStatus} /></p>
            <p><span className="text-zinc-500">Failures</span> <span className="text-red-400 font-mono">{state.failureCount} total · {state.consecutiveFailures} consecutive</span></p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={onClose} disabled={loading}>Cancel</Button>
          <Button
            size="sm"
            variant={cfg.variant}
            onClick={handleConfirm}
            disabled={loading}
          >
            {loading ? <><Loader2 size={13} className="animate-spin" /> Working…</> : cfg.confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── Safety Table ──────────────────────────────────────────────────────────────

function SafetyTable({
  states,
  loading,
  onAction,
}: {
  states: DeliverySafetyState[]
  loading: boolean
  onAction: (state: DeliverySafetyState, action: SafetyAction) => void
}) {
  return (
    <Card className="border-zinc-800 bg-zinc-900">
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Shield size={15} className="text-zinc-400" />
          Safety States
          {!loading && <span className="ml-1 text-xs font-normal text-zinc-600">({states.length})</span>}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {loading ? (
          <div className="p-8 flex items-center justify-center">
            <Loader2 size={20} className="animate-spin text-zinc-600" />
          </div>
        ) : states.length === 0 ? (
          <div className="p-10 text-center">
            <Shield size={28} className="mx-auto mb-3 text-zinc-700" />
            <p className="text-sm text-zinc-500">No safety states found</p>
            <p className="text-xs text-zinc-700 mt-1">Safety states are created when provider accounts are first used</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-800">
                  <th className="px-4 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wide">Provider Account</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wide">Safety Status</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-zinc-500 uppercase tracking-wide">Failures</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-zinc-500 uppercase tracking-wide">Consecutive</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-zinc-500 uppercase tracking-wide">Successes</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-zinc-500 uppercase tracking-wide">Req/min</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-zinc-500 uppercase tracking-wide">Req/hr</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wide">Cooldown</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wide">Circuit Reason</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-zinc-500 uppercase tracking-wide">Actions</th>
                </tr>
              </thead>
              <tbody>
                {states.map((s) => {
                  const isProblematic = ['COOLDOWN', 'CIRCUIT_OPEN', 'BLOCKED'].includes(s.safetyStatus)
                  return (
                    <tr key={s.id} className={`border-b border-zinc-800/60 hover:bg-zinc-800/30 transition-colors ${isProblematic ? 'bg-red-500/5' : ''}`}>
                      <td className="px-4 py-3">
                        <p className="font-medium text-zinc-200">{s.providerAccount.displayName}</p>
                        <p className="text-[11px] text-zinc-600 font-mono">{s.providerAccount.providerType}</p>
                      </td>
                      <td className="px-4 py-3">
                        <SafetyStatusPill status={s.safetyStatus} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className={`font-mono font-semibold text-sm ${s.failureCount > 0 ? 'text-red-400' : 'text-zinc-500'}`}>
                          {s.failureCount}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className={`font-mono font-semibold text-sm ${s.consecutiveFailures > 0 ? 'text-red-400' : 'text-zinc-500'}`}>
                          {s.consecutiveFailures}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className={`font-mono text-sm ${s.successCount > 0 ? 'text-emerald-400' : 'text-zinc-500'}`}>
                          {s.successCount}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="font-mono text-xs text-zinc-400">{s.requestsLastMinute}</span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="font-mono text-xs text-zinc-400">{s.requestsLastHour}</span>
                      </td>
                      <td className="px-4 py-3">
                        {s.cooldownUntil ? (
                          <div className="flex items-center gap-1 text-orange-400">
                            <Clock size={11} />
                            <span className="text-[11px]">{fmtDateTime(s.cooldownUntil)}</span>
                          </div>
                        ) : (
                          <span className="text-zinc-700 text-xs">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {s.circuitReason ? (
                          <span className="text-[11px] text-red-300 max-w-[150px] block truncate" title={s.circuitReason}>
                            {s.circuitReason}
                          </span>
                        ) : (
                          <span className="text-zinc-700 text-xs">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-6 text-[11px] px-2"
                            onClick={() => onAction(s, 'cooldown')}
                            title="Trigger cooldown"
                          >
                            <Clock size={10} />
                            Cooldown
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-6 text-[11px] px-2 text-red-400 border-red-500/20 hover:bg-red-500/10"
                            onClick={() => onAction(s, 'reset')}
                            title="Reset safety state"
                          >
                            <RotateCcw size={10} />
                            Reset
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-6 text-[11px] px-2 text-zinc-500"
                            onClick={() => onAction(s, 'simulate_failure')}
                            title="Simulate failure (admin test)"
                          >
                            <ZapOff size={10} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-6 text-[11px] px-2 text-zinc-500"
                            onClick={() => onAction(s, 'simulate_success')}
                            title="Simulate success (admin test)"
                          >
                            <Zap size={10} />
                          </Button>
                        </div>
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

export function AdminDeliverySafetyPage() {
  const [states, setStates] = useState<DeliverySafetyState[]>([])
  const [summary, setSummary] = useState<SafetySummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [activeState, setActiveState] = useState<DeliverySafetyState | null>(null)
  const [activeAction, setActiveAction] = useState<SafetyAction | null>(null)
  const [modalOpen, setModalOpen] = useState(false)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const [statesRes, summaryRes] = await Promise.allSettled([
        adminDeliveryApi.getDeliverySafety(),
        adminDeliveryApi.getDeliverySafetySummary(),
      ])
      if (statesRes.status === 'fulfilled') setStates(statesRes.value)
      if (summaryRes.status === 'fulfilled') setSummary(summaryRes.value)
      if (statesRes.status === 'rejected' && summaryRes.status === 'rejected') {
        setError(statesRes.reason instanceof Error ? statesRes.reason.message : 'Failed to load safety data')
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const handleAction = (state: DeliverySafetyState, action: SafetyAction) => {
    setActiveState(state)
    setActiveAction(action)
    setModalOpen(true)
  }

  return (
    <div className="p-6">
      <AdminPageHeader
        title="Safety Dashboard"
        description="Circuit breakers, cooldowns, failure tracking, and rate limits per provider account"
        actions={<AdminRefreshButton onClick={load} loading={loading} />}
      />

      {error && !loading && (
        <AdminErrorState message={error} onRetry={load} className="mb-6" />
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-4 mb-6">
        <AdminStatCard
          title="Healthy"
          value={loading ? '…' : (summary?.HEALTHY ?? '—')}
          icon={<CheckCircle2 size={15} />}
          color="success"
          loading={loading}
        />
        <AdminStatCard
          title="Warning"
          value={loading ? '…' : (summary?.WARNING ?? '—')}
          icon={<AlertTriangle size={15} />}
          color={(summary?.WARNING ?? 0) > 0 ? 'warning' : 'default'}
          loading={loading}
        />
        <AdminStatCard
          title="Cooldown"
          value={loading ? '…' : (summary?.COOLDOWN ?? '—')}
          icon={<Clock size={15} />}
          color={(summary?.COOLDOWN ?? 0) > 0 ? 'warning' : 'default'}
          loading={loading}
        />
        <AdminStatCard
          title="Circuit Open"
          value={loading ? '…' : (summary?.CIRCUIT_OPEN ?? '—')}
          icon={<Shield size={15} />}
          color={(summary?.CIRCUIT_OPEN ?? 0) > 0 ? 'danger' : 'default'}
          loading={loading}
        />
        <AdminStatCard
          title="Blocked"
          value={loading ? '…' : (summary?.BLOCKED ?? '—')}
          icon={<Shield size={15} />}
          color={(summary?.BLOCKED ?? 0) > 0 ? 'danger' : 'default'}
          loading={loading}
        />
      </div>

      {/* High Failure Accounts */}
      {summary && summary.highestFailureCounts.length > 0 && (
        <div className="mb-6 p-4 rounded-xl border border-red-500/20 bg-red-500/5">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle size={14} className="text-red-400" />
            <span className="text-sm font-semibold text-red-400">Highest Failure Counts</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {summary.highestFailureCounts.map((item) => (
              <div key={item.providerAccountId} className="flex items-center justify-between p-2.5 rounded-lg bg-zinc-800/60 border border-zinc-700/50 text-xs">
                <div>
                  <p className="text-zinc-200 font-medium">{item.displayName}</p>
                  <SafetyStatusPill status={item.safetyStatus} />
                </div>
                <div className="text-right">
                  <p className="text-red-400 font-mono font-bold">{item.failureCount}</p>
                  <p className="text-zinc-600">{item.consecutiveFailures} consec.</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Action Legend */}
      <div className="mb-4 flex items-center gap-4 text-[11px] text-zinc-600">
        <span className="flex items-center gap-1"><Clock size={10} /> Cooldown: force temporary exclusion from routing</span>
        <span className="flex items-center gap-1"><RotateCcw size={10} /> Reset: clear failure state (use with caution)</span>
        <span className="flex items-center gap-1"><ZapOff size={10} /> / <Zap size={10} /> Admin test: simulate failure/success events</span>
      </div>

      {/* Safety Table */}
      <SafetyTable states={states} loading={loading} onAction={handleAction} />

      {/* Action Modal */}
      <SafetyActionModal
        state={activeState}
        action={activeAction}
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSuccess={load}
      />
    </div>
  )
}
