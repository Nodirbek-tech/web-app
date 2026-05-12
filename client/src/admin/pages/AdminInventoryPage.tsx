import { useEffect, useState } from 'react'
import {
  Star,
  Package,
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
  Loader2,
  SlidersHorizontal,
} from 'lucide-react'
import { AdminPageHeader } from '../components/AdminPageHeader'
import { AdminRefreshButton } from '../components/AdminRefreshButton'
import { AdminStatCard } from '../components/AdminStatCard'
import { AdminErrorState } from '../components/AdminErrorState'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  adminInventoryApi,
  type InventoryAccount,
  type InventoryLedgerEntry,
  type InventorySummary,
} from '../api/admin-inventory.api'
import { fmtDateTime, fmtDateTimeShort } from '../utils/admin-formatters'
import { toast } from 'sonner'

// ─── Constants ────────────────────────────────────────────────────────────────

const LEDGER_TYPE_COLORS: Record<string, string> = {
  STOCK_IN: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
  RESERVE: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  RELEASE: 'bg-violet-500/20 text-violet-400 border-violet-500/30',
  DELIVER: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
  ADJUSTMENT: 'bg-zinc-500/20 text-zinc-400 border-zinc-500/30',
}

const PROVIDER_TYPE_LABELS: Record<string, string> = {
  INTERNAL: 'Internal',
  MOCK: 'Mock',
  FUTURE_TELEGRAM: 'Telegram',
}

const STATUS_CONFIG: Record<string, { label: string; variant: 'success' | 'warning' | 'destructive' | 'secondary' }> = {
  ACTIVE: { label: 'Active', variant: 'success' },
  PAUSED: { label: 'Paused', variant: 'warning' },
  DRAINED: { label: 'Drained', variant: 'destructive' },
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function LedgerTypeBadge({ type }: { type: string }) {
  const cls = LEDGER_TYPE_COLORS[type] ?? 'bg-zinc-700 text-zinc-300 border-zinc-600'
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-semibold whitespace-nowrap ${cls}`}>
      {type}
    </span>
  )
}

function BalanceSnapshot({ balance }: { balance: Record<string, unknown> }) {
  const a = (balance?.availableStars as number) ?? 0
  const r = (balance?.reservedStars as number) ?? 0
  const d = (balance?.deliveredStars as number) ?? 0
  return (
    <span className="font-mono text-[11px] text-zinc-500 whitespace-nowrap">
      <span className="text-zinc-300">A:</span>{a.toLocaleString()}
      <span className="mx-1 text-zinc-700">·</span>
      <span className="text-zinc-300">R:</span>{r.toLocaleString()}
      <span className="mx-1 text-zinc-700">·</span>
      <span className="text-zinc-300">D:</span>{d.toLocaleString()}
    </span>
  )
}

function AmountCell({ amount, type }: { amount: number; type: string }) {
  const isPositive = ['STOCK_IN', 'RELEASE', 'ADJUSTMENT'].includes(type) && amount > 0
  const isNeutral = type === 'DELIVER' || type === 'RESERVE'
  const isNegativeAdj = type === 'ADJUSTMENT' && amount < 0

  if (isNegativeAdj) {
    return <span className="font-mono font-semibold text-red-400">{amount.toLocaleString()}</span>
  }
  if (isNeutral) {
    return <span className="font-mono font-semibold text-zinc-300">{amount.toLocaleString()}</span>
  }
  if (isPositive) {
    return <span className="font-mono font-semibold text-emerald-400">+{amount.toLocaleString()}</span>
  }
  return <span className="font-mono font-semibold text-zinc-300">{amount.toLocaleString()}</span>
}

// ─── Adjust Modal ─────────────────────────────────────────────────────────────

interface AdjustModalProps {
  account: InventoryAccount | null
  open: boolean
  onClose: () => void
  onSuccess: () => void
}

function AdjustModal({ account, open, onClose, onSuccess }: AdjustModalProps) {
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const amountNum = parseInt(amount, 10)
  const isNegative = !isNaN(amountNum) && amountNum < 0
  const isZero = !isNaN(amountNum) && amountNum === 0

  const handleClose = () => {
    if (submitting) return
    setAmount('')
    setReason('')
    setError(null)
    onClose()
  }

  const handleSubmit = async () => {
    if (!account) return
    const parsed = parseInt(amount, 10)
    if (isNaN(parsed) || parsed === 0) {
      setError('Amount must be a non-zero integer')
      return
    }
    if (!reason.trim()) {
      setError('Reason is required')
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      await adminInventoryApi.adjustInventoryAccount(account.id, {
        amount: parsed,
        reason: reason.trim(),
        referenceType: 'ADMIN_ADJUSTMENT',
      })
      toast.success(`Adjusted ${account.name} by ${parsed > 0 ? '+' : ''}${parsed} stars`)
      handleClose()
      onSuccess()
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Adjustment failed')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && handleClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <SlidersHorizontal size={16} className="text-primary" />
            Adjust Inventory
          </DialogTitle>
          <DialogDescription>
            {account ? (
              <>
                Adjusting <span className="text-zinc-200 font-medium">{account.name}</span> —
                current available: <span className="text-zinc-200 font-mono">{account.availableStars.toLocaleString()}</span> stars
              </>
            ) : (
              'Select an account to adjust'
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="adj-amount">Amount</Label>
            <Input
              id="adj-amount"
              type="number"
              placeholder="e.g. 500 or -200"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              disabled={submitting}
            />
            <p className="text-[11px] text-zinc-600">Positive adds stars · Negative removes stars</p>
          </div>

          {isNegative && !isNaN(amountNum) && account && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300">
              <AlertTriangle size={13} className="mt-0.5 flex-shrink-0" />
              <span>
                This will reduce available balance by {Math.abs(amountNum).toLocaleString()} stars.
                New balance:{' '}
                <span className="font-mono font-semibold">
                  {(account.availableStars + amountNum).toLocaleString()}
                </span>{' '}
                stars. The backend will reject this if it results in a negative balance.
              </span>
            </div>
          )}

          {isZero && amount !== '' && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-zinc-800 border border-zinc-700 text-xs text-zinc-400">
              <AlertTriangle size={13} className="flex-shrink-0" />
              Amount cannot be zero.
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="adj-reason">Reason</Label>
            <Input
              id="adj-reason"
              type="text"
              placeholder="e.g. Manual top-up for batch order"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={submitting}
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-300">
              <AlertTriangle size={13} className="mt-0.5 flex-shrink-0" />
              {error}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" size="sm" onClick={handleClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={handleSubmit}
            disabled={submitting || isZero || amount === ''}
          >
            {submitting ? (
              <>
                <Loader2 size={13} className="animate-spin" />
                Adjusting…
              </>
            ) : (
              'Confirm Adjustment'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── Summary Cards ────────────────────────────────────────────────────────────

function SummaryCards({
  summary,
  loading,
}: {
  summary: InventorySummary | null
  loading: boolean
}) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 mb-6">
      <AdminStatCard
        title="Available Stars"
        value={loading ? '…' : (summary?.totalAvailableStars ?? 0).toLocaleString()}
        icon={<Star size={15} />}
        color="info"
        loading={loading}
      />
      <AdminStatCard
        title="Reserved Stars"
        value={loading ? '…' : (summary?.totalReservedStars ?? 0).toLocaleString()}
        icon={<Package size={15} />}
        color="purple"
        loading={loading}
      />
      <AdminStatCard
        title="Delivered Stars"
        value={loading ? '…' : (summary?.totalDeliveredStars ?? 0).toLocaleString()}
        icon={<TrendingUp size={15} />}
        color="success"
        loading={loading}
      />
      <AdminStatCard
        title="Low Balance"
        value={loading ? '…' : (summary?.lowBalanceAccounts ?? 0).toLocaleString()}
        icon={<AlertTriangle size={15} />}
        color={summary && summary.lowBalanceAccounts > 0 ? 'warning' : 'default'}
        loading={loading}
      />
      <AdminStatCard
        title="Active Accounts"
        value={loading ? '…' : (summary?.activeAccounts ?? 0).toLocaleString()}
        icon={<CheckCircle2 size={15} />}
        color="success"
        loading={loading}
      />
    </div>
  )
}

// ─── Accounts Table ───────────────────────────────────────────────────────────

function AccountsTable({
  accounts,
  loading,
  onAdjust,
}: {
  accounts: InventoryAccount[]
  loading: boolean
  onAdjust: (acc: InventoryAccount) => void
}) {
  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Package size={15} className="text-zinc-400" />
          Inventory Accounts
          {!loading && (
            <span className="ml-1 text-xs font-normal text-zinc-600">
              ({accounts.length})
            </span>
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
            <Package size={28} className="mx-auto mb-3 text-zinc-700" />
            <p className="text-sm text-zinc-500">No inventory accounts found</p>
            <p className="text-xs text-zinc-700 mt-1">Run the seed script to create demo accounts</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-800">
                  <th className="px-4 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wide">Account</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wide">Provider</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wide">Status</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-zinc-500 uppercase tracking-wide">Available</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-zinc-500 uppercase tracking-wide">Reserved</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-zinc-500 uppercase tracking-wide">Delivered</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-zinc-500 uppercase tracking-wide">Threshold</th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-zinc-500 uppercase tracking-wide">Health</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-zinc-500 uppercase tracking-wide">Actions</th>
                </tr>
              </thead>
              <tbody>
                {accounts.map((acc) => {
                  const statusCfg = STATUS_CONFIG[acc.status] ?? { label: acc.status, variant: 'secondary' as const }
                  return (
                    <tr key={acc.id} className="border-b border-zinc-800/60 hover:bg-zinc-800/30 transition-colors">
                      <td className="px-4 py-3">
                        <p className="font-medium text-zinc-200">{acc.name}</p>
                        <p className="text-[11px] text-zinc-600 font-mono truncate max-w-[120px]">{acc.id}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs text-zinc-400 font-mono">
                          {PROVIDER_TYPE_LABELS[acc.providerType] ?? acc.providerType}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={statusCfg.variant}>{statusCfg.label}</Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="font-mono font-semibold text-zinc-200">
                          {acc.availableStars.toLocaleString()}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className={`font-mono text-sm ${acc.reservedStars > 0 ? 'text-blue-400' : 'text-zinc-600'}`}>
                          {acc.reservedStars.toLocaleString()}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="font-mono text-sm text-zinc-500">
                          {acc.deliveredStars.toLocaleString()}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="font-mono text-xs text-zinc-600">
                          {acc.lowBalanceThreshold.toLocaleString()}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        {acc.lowBalance ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-semibold bg-amber-500/20 text-amber-400 border-amber-500/30 whitespace-nowrap">
                            <AlertTriangle size={9} />
                            LOW
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-semibold bg-emerald-500/20 text-emerald-400 border-emerald-500/30 whitespace-nowrap">
                            <CheckCircle2 size={9} />
                            OK
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 text-xs"
                          onClick={() => onAdjust(acc)}
                        >
                          <SlidersHorizontal size={12} />
                          Adjust
                        </Button>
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

// ─── Ledger Table ─────────────────────────────────────────────────────────────

function LedgerTable({
  entries,
  loading,
  total,
  page,
  limit,
  onPageChange,
}: {
  entries: InventoryLedgerEntry[]
  loading: boolean
  total: number
  page: number
  limit: number
  onPageChange: (p: number) => void
}) {
  const totalPages = Math.ceil(total / limit)

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <Star size={15} className="text-zinc-400" />
            Ledger History
            {!loading && (
              <span className="ml-1 text-xs font-normal text-zinc-600">({total} entries)</span>
            )}
          </CardTitle>
          {totalPages > 1 && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                disabled={page <= 1 || loading}
                onClick={() => onPageChange(page - 1)}
              >
                Prev
              </Button>
              <span className="text-xs text-zinc-500">
                {page} / {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                disabled={page >= totalPages || loading}
                onClick={() => onPageChange(page + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {loading ? (
          <div className="p-8 flex items-center justify-center">
            <Loader2 size={20} className="animate-spin text-zinc-600" />
          </div>
        ) : entries.length === 0 ? (
          <div className="p-10 text-center">
            <Star size={28} className="mx-auto mb-3 text-zinc-700" />
            <p className="text-sm text-zinc-500">No ledger entries found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-800">
                  <th className="px-4 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wide">Date</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wide">Account</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wide">Type</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-zinc-500 uppercase tracking-wide">Amount</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wide">Reference</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wide">Balance Before</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wide">Balance After</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <tr key={entry.id} className="border-b border-zinc-800/60 hover:bg-zinc-800/20 transition-colors">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="text-xs text-zinc-300">{fmtDateTimeShort(entry.createdAt)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-sm text-zinc-300">
                        {entry.inventoryAccount?.name ?? entry.inventoryAccountId.slice(0, 8) + '…'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <LedgerTypeBadge type={entry.type} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <AmountCell amount={entry.amount} type={entry.type} />
                    </td>
                    <td className="px-4 py-3">
                      {entry.referenceType ? (
                        <div>
                          <p className="text-xs text-zinc-400">{entry.referenceType}</p>
                          {entry.referenceId && (
                            <p className="text-[11px] text-zinc-600 font-mono">{entry.referenceId}</p>
                          )}
                        </div>
                      ) : (
                        <span className="text-zinc-700 text-xs">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <BalanceSnapshot balance={entry.balanceBefore} />
                    </td>
                    <td className="px-4 py-3">
                      <BalanceSnapshot balance={entry.balanceAfter} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export function AdminInventoryPage() {
  const [accounts, setAccounts] = useState<InventoryAccount[]>([])
  const [summary, setSummary] = useState<InventorySummary | null>(null)
  const [ledgerEntries, setLedgerEntries] = useState<InventoryLedgerEntry[]>([])
  const [ledgerTotal, setLedgerTotal] = useState(0)
  const [ledgerPage, setLedgerPage] = useState(1)
  const LEDGER_LIMIT = 20

  const [accountsLoading, setAccountsLoading] = useState(true)
  const [ledgerLoading, setLedgerLoading] = useState(true)
  const [accountsError, setAccountsError] = useState<string | null>(null)

  const [adjustTarget, setAdjustTarget] = useState<InventoryAccount | null>(null)
  const [adjustOpen, setAdjustOpen] = useState(false)

  const loadAccounts = async () => {
    setAccountsLoading(true)
    setAccountsError(null)
    try {
      const data = await adminInventoryApi.getInventoryAccounts()
      setAccounts(data.accounts)
      setSummary(data.summary)
    } catch (e: unknown) {
      setAccountsError(e instanceof Error ? e.message : 'Failed to load inventory accounts')
    } finally {
      setAccountsLoading(false)
    }
  }

  const loadLedger = async (page = 1) => {
    setLedgerLoading(true)
    try {
      const data = await adminInventoryApi.getInventoryLedger({ page, limit: LEDGER_LIMIT })
      setLedgerEntries(data.items)
      setLedgerTotal(data.total)
      setLedgerPage(page)
    } catch {
      // Ledger failure is non-blocking — accounts are still shown
    } finally {
      setLedgerLoading(false)
    }
  }

  const handleRefresh = async () => {
    await Promise.allSettled([loadAccounts(), loadLedger(ledgerPage)])
  }

  useEffect(() => {
    loadAccounts()
    loadLedger(1)
  }, [])

  const openAdjust = (acc: InventoryAccount) => {
    setAdjustTarget(acc)
    setAdjustOpen(true)
  }

  const handleAdjustSuccess = () => {
    loadAccounts()
    loadLedger(ledgerPage)
  }

  const isLoading = accountsLoading || ledgerLoading

  return (
    <div className="p-6">
      <AdminPageHeader
        title="Inventory"
        description="Stars stock and ledger accounting foundation"
        actions={<AdminRefreshButton onClick={handleRefresh} loading={isLoading} />}
      />

      {/* Summary Cards */}
      <SummaryCards summary={summary} loading={accountsLoading} />

      {/* Accounts error */}
      {accountsError && !accountsLoading && (
        <AdminErrorState message={accountsError} onRetry={loadAccounts} className="mb-6" />
      )}

      {/* Accounts Table */}
      {!accountsError && (
        <AccountsTable
          accounts={accounts}
          loading={accountsLoading}
          onAdjust={openAdjust}
        />
      )}

      {/* Ledger Table */}
      <LedgerTable
        entries={ledgerEntries}
        loading={ledgerLoading}
        total={ledgerTotal}
        page={ledgerPage}
        limit={LEDGER_LIMIT}
        onPageChange={(p) => loadLedger(p)}
      />

      {/* Adjust Modal */}
      <AdjustModal
        account={adjustTarget}
        open={adjustOpen}
        onClose={() => setAdjustOpen(false)}
        onSuccess={handleAdjustSuccess}
      />
    </div>
  )
}
