import { useEffect, useState } from 'react'
import {
  CheckCircle2,
  AlertTriangle,
  Loader2,
  RefreshCw,
  X,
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
import { fmtDateTimeShort, fmtProductType, fmtTimeAgo } from '../utils/admin-formatters'
import {
  adminDeliveryApi,
  type DeliveryConfirmation,
  type ConfirmationsSummary,
  type DeliveryConfirmationStatus,
  type DeliveryReconciliationStatus,
} from '../api/admin-delivery.api'
import { toast } from 'sonner'

// ─── Status Config ─────────────────────────────────────────────────────────────

const CONFIRMATION_STATUS_CONFIG: Record<DeliveryConfirmationStatus, { label: string; cls: string }> = {
  PENDING: { label: 'Pending', cls: 'bg-amber-500/15 text-amber-400 border-amber-500/20' },
  CONFIRMED: { label: 'Confirmed', cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/20' },
  FAILED: { label: 'Failed', cls: 'bg-red-500/15 text-red-400 border-red-500/20' },
  PARTIAL: { label: 'Partial', cls: 'bg-orange-500/15 text-orange-400 border-orange-500/20' },
  UNKNOWN: { label: 'Unknown', cls: 'bg-zinc-700/40 text-zinc-400 border-zinc-700/40' },
  EXPIRED: { label: 'Expired', cls: 'bg-zinc-700/40 text-zinc-400 border-zinc-700/40' },
}

const RECONCILIATION_STATUS_CONFIG: Record<DeliveryReconciliationStatus, { label: string; cls: string }> = {
  NOT_REQUIRED: { label: 'Not Required', cls: 'bg-zinc-700/40 text-zinc-400 border-zinc-700/40' },
  PENDING: { label: 'Pending', cls: 'bg-amber-500/15 text-amber-400 border-amber-500/20' },
  RECONCILED: { label: 'Reconciled', cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/20' },
  MISMATCH: { label: 'Mismatch', cls: 'bg-red-500/15 text-red-400 border-red-500/20' },
  FAILED: { label: 'Failed', cls: 'bg-red-500/15 text-red-400 border-red-500/20' },
}

function StatusPill({ status, type }: { status: string; type: 'confirmation' | 'reconciliation' }) {
  const cfg =
    type === 'confirmation'
      ? (CONFIRMATION_STATUS_CONFIG[status as DeliveryConfirmationStatus] ?? { label: status, cls: 'bg-zinc-700/40 text-zinc-400 border-zinc-700/40' })
      : (RECONCILIATION_STATUS_CONFIG[status as DeliveryReconciliationStatus] ?? { label: status, cls: 'bg-zinc-700/40 text-zinc-400 border-zinc-700/40' })
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border leading-none whitespace-nowrap ${cfg.cls}`}>
      {cfg.label}
    </span>
  )
}

// ─── Reconcile Modal ───────────────────────────────────────────────────────────

interface ReconcileModalProps {
  confirmation: DeliveryConfirmation | null
  open: boolean
  onClose: () => void
  onSuccess: () => void
}

function ReconcileModal({ confirmation, open, onClose, onSuccess }: ReconcileModalProps) {
  const [loading, setLoading] = useState(false)

  const handleConfirm = async () => {
    if (!confirmation) return
    setLoading(true)
    try {
      await adminDeliveryApi.reconcileDeliveryConfirmation(confirmation.id)
      toast.success('Reconciliation triggered')
      onClose()
      onSuccess()
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Reconciliation failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <RefreshCw size={16} className="text-primary" />
            Manual Reconcile
          </DialogTitle>
          <DialogDescription>
            This will trigger manual reconciliation for confirmation{' '}
            {confirmation && <span className="font-mono text-zinc-300">{confirmation.id.slice(0, 8)}…</span>}.
            This is a safe read-and-update operation.
          </DialogDescription>
        </DialogHeader>
        {confirmation && (
          <div className="py-2 space-y-2 text-xs">
            <div className="flex items-center gap-3 p-3 rounded-lg bg-zinc-800/60 border border-zinc-700/50">
              <div className="flex-1 space-y-1">
                <p><span className="text-zinc-500">Order</span> <span className="font-mono text-zinc-300">{confirmation.order.orderNumber}</span></p>
                <p><span className="text-zinc-500">Provider</span> <span className="text-zinc-300">{confirmation.providerType}</span></p>
                <p><span className="text-zinc-500">Status</span> <StatusPill status={confirmation.status} type="confirmation" /></p>
                <p><span className="text-zinc-500">Reconciliation</span> <StatusPill status={confirmation.reconciliationStatus} type="reconciliation" /></p>
              </div>
            </div>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button size="sm" onClick={handleConfirm} disabled={loading}>
            {loading ? <><Loader2 size={13} className="animate-spin" /> Reconciling…</> : 'Confirm Reconcile'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── Filters Bar ───────────────────────────────────────────────────────────────

interface Filters {
  status: string
  reconciliationStatus: string
  providerType: string
}

function FiltersBar({ filters, onChange }: { filters: Filters; onChange: (f: Filters) => void }) {
  const update = (key: keyof Filters, value: string) => onChange({ ...filters, [key]: value })
  const hasActive = filters.status !== '' || filters.reconciliationStatus !== '' || filters.providerType !== ''

  return (
    <div className="flex flex-wrap items-end gap-3 mb-5">
      <div className="space-y-1">
        <label className="text-[11px] text-zinc-500 uppercase tracking-wide">Status</label>
        <select
          value={filters.status}
          onChange={(e) => update('status', e.target.value)}
          className="h-8 rounded-md border border-zinc-700 bg-zinc-800 px-2 text-xs text-zinc-200 focus:outline-none focus:ring-1 focus:ring-primary"
        >
          <option value="">All</option>
          {(['PENDING', 'CONFIRMED', 'FAILED', 'PARTIAL', 'UNKNOWN', 'EXPIRED'] as DeliveryConfirmationStatus[]).map((s) => (
            <option key={s} value={s}>{CONFIRMATION_STATUS_CONFIG[s].label}</option>
          ))}
        </select>
      </div>
      <div className="space-y-1">
        <label className="text-[11px] text-zinc-500 uppercase tracking-wide">Reconciliation</label>
        <select
          value={filters.reconciliationStatus}
          onChange={(e) => update('reconciliationStatus', e.target.value)}
          className="h-8 rounded-md border border-zinc-700 bg-zinc-800 px-2 text-xs text-zinc-200 focus:outline-none focus:ring-1 focus:ring-primary"
        >
          <option value="">All</option>
          {(['NOT_REQUIRED', 'PENDING', 'RECONCILED', 'MISMATCH', 'FAILED'] as DeliveryReconciliationStatus[]).map((s) => (
            <option key={s} value={s}>{RECONCILIATION_STATUS_CONFIG[s].label}</option>
          ))}
        </select>
      </div>
      <div className="space-y-1">
        <label className="text-[11px] text-zinc-500 uppercase tracking-wide">Provider</label>
        <select
          value={filters.providerType}
          onChange={(e) => update('providerType', e.target.value)}
          className="h-8 rounded-md border border-zinc-700 bg-zinc-800 px-2 text-xs text-zinc-200 focus:outline-none focus:ring-1 focus:ring-primary"
        >
          <option value="">All</option>
          <option value="MOCK">Mock</option>
          <option value="TELEGRAM_REAL">Telegram Real</option>
        </select>
      </div>
      {hasActive && (
        <Button
          variant="ghost"
          size="sm"
          className="h-8 text-xs text-zinc-500 hover:text-zinc-300"
          onClick={() => onChange({ status: '', reconciliationStatus: '', providerType: '' })}
        >
          <X size={12} /> Clear
        </Button>
      )}
    </div>
  )
}

// ─── Confirmations Table ───────────────────────────────────────────────────────

function ConfirmationsTable({
  items,
  loading,
  total,
  page,
  totalPages,
  onPageChange,
  onReconcile,
}: {
  items: DeliveryConfirmation[]
  loading: boolean
  total: number
  page: number
  totalPages: number
  onPageChange: (p: number) => void
  onReconcile: (c: DeliveryConfirmation) => void
}) {
  return (
    <Card className="border-zinc-800 bg-zinc-900">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <CheckCircle2 size={15} className="text-zinc-400" />
            Delivery Confirmations
            {!loading && <span className="ml-1 text-xs font-normal text-zinc-600">({total})</span>}
          </CardTitle>
          {totalPages > 1 && (
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" className="h-7 text-xs" disabled={page <= 1 || loading} onClick={() => onPageChange(page - 1)}>Prev</Button>
              <span className="text-xs text-zinc-500">{page} / {totalPages}</span>
              <Button variant="outline" size="sm" className="h-7 text-xs" disabled={page >= totalPages || loading} onClick={() => onPageChange(page + 1)}>Next</Button>
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {loading ? (
          <div className="p-8 flex items-center justify-center">
            <Loader2 size={20} className="animate-spin text-zinc-600" />
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center">
            <CheckCircle2 size={28} className="mx-auto mb-3 text-zinc-700" />
            <p className="text-sm text-zinc-500">No confirmations found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-800">
                  <th className="px-4 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wide">Order</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wide">Provider</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wide">Status</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wide">Reconciliation</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-zinc-500 uppercase tracking-wide">Qty</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wide">Product</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wide">Provider Ref</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wide">Created</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-zinc-500 uppercase tracking-wide">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((c) => {
                  const canReconcile = ['PENDING', 'MISMATCH'].includes(c.reconciliationStatus)
                  return (
                    <tr key={c.id} className="border-b border-zinc-800/60 hover:bg-zinc-800/30 transition-colors">
                      <td className="px-4 py-3">
                        <p className="font-medium text-zinc-200 font-mono text-xs">{c.order.orderNumber}</p>
                        <p className="text-[11px] text-zinc-600 font-mono">{c.orderId.slice(0, 8)}…</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs font-mono text-zinc-400">{c.providerType}</span>
                        {c.providerAccount && (
                          <p className="text-[11px] text-zinc-600">{c.providerAccount.displayName}</p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <StatusPill status={c.status} type="confirmation" />
                      </td>
                      <td className="px-4 py-3">
                        <StatusPill status={c.reconciliationStatus} type="reconciliation" />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="font-mono font-semibold text-zinc-200">{c.quantity.toLocaleString()}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs text-zinc-400">{fmtProductType(c.productType)}</span>
                      </td>
                      <td className="px-4 py-3">
                        {c.providerReferenceId ? (
                          <span className="text-[11px] font-mono text-zinc-500">{c.providerReferenceId}</span>
                        ) : (
                          <span className="text-zinc-700 text-xs">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-xs text-zinc-400">{fmtDateTimeShort(c.createdAt)}</p>
                        <p className="text-[11px] text-zinc-600">{fmtTimeAgo(c.createdAt)}</p>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canReconcile && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs"
                            onClick={() => onReconcile(c)}
                          >
                            <RefreshCw size={11} />
                            Reconcile
                          </Button>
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

const PAGE_LIMIT = 25

export function AdminDeliveryConfirmationsPage() {
  const [summary, setSummary] = useState<ConfirmationsSummary | null>(null)
  const [items, setItems] = useState<DeliveryConfirmation[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [summaryLoading, setSummaryLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filters, setFilters] = useState<Filters>({ status: '', reconciliationStatus: '', providerType: '' })

  const [reconcileTarget, setReconcileTarget] = useState<DeliveryConfirmation | null>(null)
  const [reconcileOpen, setReconcileOpen] = useState(false)

  const loadSummary = async () => {
    setSummaryLoading(true)
    try {
      const data = await adminDeliveryApi.getDeliveryConfirmationSummary()
      setSummary(data)
    } catch {
      // Non-blocking
    } finally {
      setSummaryLoading(false)
    }
  }

  const loadItems = async (p = 1, f = filters) => {
    setLoading(true)
    setError(null)
    try {
      const data = await adminDeliveryApi.getDeliveryConfirmations({
        page: p,
        limit: PAGE_LIMIT,
        ...(f.status ? { status: f.status } : {}),
        ...(f.reconciliationStatus ? { reconciliationStatus: f.reconciliationStatus } : {}),
        ...(f.providerType ? { providerType: f.providerType } : {}),
      })
      setItems(data.items ?? [])
      setTotal(data.total ?? 0)
      setPage(data.page ?? p)
      setTotalPages(data.totalPages ?? 1)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load confirmations')
    } finally {
      setLoading(false)
    }
  }

  const handleRefresh = () => {
    loadSummary()
    loadItems(page, filters)
  }

  const handleFiltersChange = (f: Filters) => {
    setFilters(f)
    loadItems(1, f)
  }

  const handlePageChange = (p: number) => {
    loadItems(p, filters)
  }

  useEffect(() => {
    loadSummary()
    loadItems(1)
  }, [])

  return (
    <div className="p-6">
      <AdminPageHeader
        title="Delivery Confirmations"
        description="Track delivery confirmation status and reconciliation"
        actions={<AdminRefreshButton onClick={handleRefresh} loading={loading || summaryLoading} />}
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
        <AdminStatCard
          title="Pending"
          value={summaryLoading ? '…' : (summary?.pendingConfirmations ?? '—')}
          icon={<AlertTriangle size={15} />}
          color={(summary?.pendingConfirmations ?? 0) > 0 ? 'warning' : 'default'}
          loading={summaryLoading}
        />
        <AdminStatCard
          title="Mismatches"
          value={summaryLoading ? '…' : (summary?.mismatches ?? '—')}
          icon={<AlertTriangle size={15} />}
          color={(summary?.mismatches ?? 0) > 0 ? 'danger' : 'default'}
          loading={summaryLoading}
        />
        <AdminStatCard
          title="Failed"
          value={summaryLoading ? '…' : (summary?.failedConfirmations ?? '—')}
          icon={<AlertTriangle size={15} />}
          color={(summary?.failedConfirmations ?? 0) > 0 ? 'danger' : 'default'}
          loading={summaryLoading}
        />
        <AdminStatCard
          title="Confirmed"
          value={summaryLoading ? '…' : (summary?.countsByStatus?.CONFIRMED ?? '—')}
          icon={<CheckCircle2 size={15} />}
          color="success"
          loading={summaryLoading}
        />
      </div>

      {error && !loading && (
        <AdminErrorState message={error} onRetry={() => loadItems(page, filters)} className="mb-6" />
      )}

      {/* Filters */}
      <FiltersBar filters={filters} onChange={handleFiltersChange} />

      {/* Table */}
      <ConfirmationsTable
        items={items}
        loading={loading}
        total={total}
        page={page}
        totalPages={totalPages}
        onPageChange={handlePageChange}
        onReconcile={(c) => { setReconcileTarget(c); setReconcileOpen(true) }}
      />

      {/* Reconcile Modal */}
      <ReconcileModal
        confirmation={reconcileTarget}
        open={reconcileOpen}
        onClose={() => setReconcileOpen(false)}
        onSuccess={handleRefresh}
      />
    </div>
  )
}
