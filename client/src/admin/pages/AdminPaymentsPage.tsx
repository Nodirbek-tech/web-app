import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { ExternalLink, BarChart2, RefreshCw } from 'lucide-react'
import { AdminPageHeader } from '../components/AdminPageHeader'
import { AdminDataTable, type AdminColumn } from '../components/AdminDataTable'
import { AdminStatusBadge } from '../components/AdminStatusBadge'
import { AdminRefreshButton } from '../components/AdminRefreshButton'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { adminPaymentsApi, type ReconciliationSummary } from '../api/admin-payments.api'
import { fmtUzs, fmtDateTimeShort, fmtUserName, fmtProvider } from '../utils/admin-formatters'
import type { AdminPayment, PaginatedResponse } from '../types/admin.types'

const STATUS_OPTIONS = [
  { value: 'all', label: 'All Statuses' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'INITIATED', label: 'Initiated' },
  { value: 'SUCCESS', label: 'Success' },
  { value: 'FAILED', label: 'Failed' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'EXPIRED', label: 'Expired' },
]

const PROVIDER_OPTIONS = [
  { value: 'all', label: 'All Providers' },
  { value: 'MOCK', label: 'Mock' },
  { value: 'PAYME', label: 'Payme' },
  { value: 'CLICK', label: 'Click' },
]

const RECON_PROVIDERS = ['PAYME', 'CLICK', 'MOCK']

export function AdminPaymentsPage() {
  const navigate = useNavigate()
  const [result, setResult] = useState<PaginatedResponse<AdminPayment>>({
    data: [],
    meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState('all')
  const [provider, setProvider] = useState('all')
  const [page, setPage] = useState(1)
  const [reconProvider, setReconProvider] = useState('PAYME')
  const [recon, setRecon] = useState<ReconciliationSummary | null>(null)
  const [reconLoading, setReconLoading] = useState(false)

  const load = useCallback(async (p = page) => {
    setLoading(true)
    setError(null)
    try {
      const data = await adminPaymentsApi.getAll({
        page: p,
        limit: 20,
        ...(status !== 'all' ? { status } : {}),
        ...(provider !== 'all' ? { provider } : {}),
      })
      setResult(data)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load payments')
    } finally {
      setLoading(false)
    }
  }, [page, status, provider])

  useEffect(() => { load() }, [page, status, provider])

  const loadRecon = useCallback(async () => {
    setReconLoading(true)
    try {
      const data = await adminPaymentsApi.getReconciliation(reconProvider)
      setRecon(data)
    } catch { /* ignore */ } finally {
      setReconLoading(false)
    }
  }, [reconProvider])

  useEffect(() => { loadRecon() }, [reconProvider])

  const columns: AdminColumn<AdminPayment>[] = [
    {
      key: 'id',
      header: 'Transaction ID',
      render: (p) => <span className="font-mono text-xs text-zinc-400">{p.id.slice(0, 12)}…</span>,
    },
    {
      key: 'order',
      header: 'Order',
      render: (p) => (
        <div>
          <p className="text-sm text-zinc-200 font-mono text-xs">{p.order?.orderNumber ?? p.orderId.slice(0, 12) + '…'}</p>
          {p.order?.user && <p className="text-xs text-zinc-600">{fmtUserName(p.order.user)}</p>}
        </div>
      ),
    },
    {
      key: 'provider',
      header: 'Provider',
      render: (p) => <span className="text-sm text-zinc-300">{fmtProvider(p.provider)}</span>,
    },
    {
      key: 'amount',
      header: 'Amount',
      render: (p) => (
        <span className="text-sm font-medium text-white tabular-nums whitespace-nowrap">
          {fmtUzs(p.amount ?? p.amountUzs)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (p) => <AdminStatusBadge status={p.status} type="payment" />,
    },
    {
      key: 'providerTransactionId',
      header: 'Provider TX',
      render: (p) => (
        <span className="font-mono text-xs text-zinc-500">
          {p.providerTransactionId ? p.providerTransactionId.slice(0, 16) + '…' : '—'}
        </span>
      ),
    },
    {
      key: 'createdAt',
      header: 'Created',
      render: (p) => <span className="text-xs text-zinc-500 whitespace-nowrap">{fmtDateTimeShort(p.createdAt)}</span>,
    },
    {
      key: 'actions',
      header: '',
      width: '48px',
      render: (p) => (
        <button
          onClick={() => navigate(`/admin/payments/${p.id}`)}
          className="text-zinc-600 hover:text-primary transition-colors"
        >
          <ExternalLink size={14} />
        </button>
      ),
    },
  ]

  return (
    <div className="p-6">
      <AdminPageHeader
        title="Payments"
        description={`${result.meta.total} total transactions`}
        actions={<AdminRefreshButton onClick={() => load(page)} loading={loading} />}
      />

      {/* Reconciliation card */}
      <Card className="mb-6">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-sm">
              <BarChart2 size={15} className="text-primary" />
              24h Reconciliation
            </CardTitle>
            <div className="flex items-center gap-2">
              <Select value={reconProvider} onValueChange={setReconProvider}>
                <SelectTrigger className="h-7 w-[110px] text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {RECON_PROVIDERS.map((p) => (
                    <SelectItem key={p} value={p} className="text-xs">{p}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <button
                onClick={loadRecon}
                disabled={reconLoading}
                className="p-1.5 rounded-lg hover:bg-zinc-800 text-zinc-500 hover:text-zinc-300 transition-colors disabled:opacity-40"
              >
                <RefreshCw size={13} className={reconLoading ? 'animate-spin' : ''} />
              </button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {recon ? (
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
              {[
                { label: 'Total', value: recon.totalTransactions, color: 'text-zinc-300' },
                { label: 'Success', value: recon.successCount, color: 'text-emerald-400' },
                { label: 'Failed', value: recon.failedCount, color: 'text-red-400' },
                { label: 'Expired', value: recon.expiredCount, color: 'text-amber-400' },
                { label: 'Pending', value: recon.pendingCount, color: 'text-blue-400' },
                { label: 'Volume', value: fmtUzs(recon.totalAmountUzs), color: 'text-white' },
              ].map((item) => (
                <div key={item.label} className="text-center p-2 rounded-lg bg-zinc-900 border border-zinc-800">
                  <p className={`text-base font-bold tabular-nums ${item.color}`}>{item.value}</p>
                  <p className="text-[10px] text-zinc-600 mt-0.5">{item.label}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="h-12 flex items-center justify-center text-xs text-zinc-600">
              {reconLoading ? 'Loading…' : 'No data'}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex gap-3 mb-6 flex-wrap">
        <Select value={status} onValueChange={(v) => { setStatus(v); setPage(1) }}>
          <SelectTrigger className="w-[160px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUS_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={provider} onValueChange={(v) => { setProvider(v); setPage(1) }}>
          <SelectTrigger className="w-[160px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PROVIDER_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <AdminDataTable
        columns={columns}
        data={result.data}
        loading={loading}
        error={error}
        onRetry={() => load(page)}
        emptyTitle="No payments found"
        emptyDescription="Try adjusting your filters"
        pagination={result.meta}
        onPageChange={(p) => setPage(p)}
      />
    </div>
  )
}
