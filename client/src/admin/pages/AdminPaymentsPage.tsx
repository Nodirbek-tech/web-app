import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { ExternalLink } from 'lucide-react'
import { AdminPageHeader } from '../components/AdminPageHeader'
import { AdminDataTable, type AdminColumn } from '../components/AdminDataTable'
import { AdminStatusBadge } from '../components/AdminStatusBadge'
import { AdminRefreshButton } from '../components/AdminRefreshButton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { adminPaymentsApi } from '../api/admin-payments.api'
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
