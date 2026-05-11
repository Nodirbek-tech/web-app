import { useEffect, useState, useCallback } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { ExternalLink } from 'lucide-react'
import { AdminPageHeader } from '../components/AdminPageHeader'
import { AdminDataTable, type AdminColumn } from '../components/AdminDataTable'
import { AdminStatusBadge } from '../components/AdminStatusBadge'
import { AdminRefreshButton } from '../components/AdminRefreshButton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { adminFulfillmentsApi } from '../api/admin-fulfillments.api'
import { fmtDateTimeShort, fmtProductType } from '../utils/admin-formatters'
import type { AdminFulfillment, PaginatedResponse } from '../types/admin.types'

const STATUS_OPTIONS = [
  { value: 'all', label: 'All Statuses' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'FAILED', label: 'Failed' },
  { value: 'MAX_RETRIES_EXCEEDED', label: 'Max Retries' },
  { value: 'CANCELLED', label: 'Cancelled' },
]

const TYPE_OPTIONS = [
  { value: 'all', label: 'All Types' },
  { value: 'TELEGRAM_STARS', label: '⭐ Stars' },
  { value: 'TELEGRAM_PREMIUM', label: '👑 Premium' },
]

export function AdminFulfillmentsPage() {
  const navigate = useNavigate()
  const [result, setResult] = useState<PaginatedResponse<AdminFulfillment>>({
    data: [],
    meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState('all')
  const [type, setType] = useState('all')
  const [page, setPage] = useState(1)

  const load = useCallback(async (p = page) => {
    setLoading(true)
    setError(null)
    try {
      const data = await adminFulfillmentsApi.getAll({
        page: p,
        limit: 20,
        ...(status !== 'all' ? { status } : {}),
        ...(type !== 'all' ? { type } : {}),
      })
      setResult(data)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load fulfillments')
    } finally {
      setLoading(false)
    }
  }, [page, status, type])

  useEffect(() => { load() }, [page, status, type])

  const columns: AdminColumn<AdminFulfillment>[] = [
    {
      key: 'id',
      header: 'ID',
      render: (f) => <span className="font-mono text-xs text-zinc-400">{f.id.slice(0, 12)}…</span>,
    },
    {
      key: 'orderId',
      header: 'Order',
      render: (f) => (
        <Link
          to={`/admin/orders/${f.orderId}`}
          onClick={(e) => e.stopPropagation()}
          className="font-mono text-xs text-primary hover:underline"
        >
          {f.orderId.slice(0, 12)}…
        </Link>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      render: (f) => <span className="text-sm text-zinc-300">{fmtProductType(f.type)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (f) => <AdminStatusBadge status={f.status} type="fulfillment" />,
    },
    {
      key: 'attempts',
      header: 'Attempts',
      render: (f) => (
        <span className={`text-sm tabular-nums ${f.attemptNumber >= f.maxAttempts ? 'text-red-400' : 'text-zinc-300'}`}>
          {f.attemptNumber} / {f.maxAttempts}
        </span>
      ),
    },
    {
      key: 'provider',
      header: 'Provider',
      render: (f) => <span className="text-xs text-zinc-500">{f.provider}</span>,
    },
    {
      key: 'error',
      header: 'Error',
      render: (f) => (
        <span className="text-xs text-red-400 max-w-[200px] truncate block">
          {f.errorMessage ?? '—'}
        </span>
      ),
    },
    {
      key: 'updatedAt',
      header: 'Updated',
      render: (f) => <span className="text-xs text-zinc-500 whitespace-nowrap">{fmtDateTimeShort(f.updatedAt)}</span>,
    },
    {
      key: 'actions',
      header: '',
      width: '48px',
      render: (f) => (
        <button
          onClick={() => navigate(`/admin/fulfillments/${f.id}`)}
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
        title="Fulfillments"
        description={`${result.meta.total} total fulfillment logs`}
        actions={<AdminRefreshButton onClick={() => load(page)} loading={loading} />}
      />

      <div className="flex gap-3 mb-6 flex-wrap">
        <Select value={status} onValueChange={(v: string) => { setStatus(v); setPage(1) }}>
          <SelectTrigger className="w-[160px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUS_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={type} onValueChange={(v: string) => { setType(v); setPage(1) }}>
          <SelectTrigger className="w-[160px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {TYPE_OPTIONS.map((o) => (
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
        emptyTitle="No fulfillments found"
        emptyDescription="Try adjusting your filters"
        pagination={result.meta}
        onPageChange={(p) => setPage(p)}
      />
    </div>
  )
}
