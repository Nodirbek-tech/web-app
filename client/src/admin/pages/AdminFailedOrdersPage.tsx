import { useEffect, useState, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ExternalLink } from 'lucide-react'
import { AdminPageHeader } from '../components/AdminPageHeader'
import { AdminDataTable, type AdminColumn } from '../components/AdminDataTable'
import { AdminStatusBadge } from '../components/AdminStatusBadge'
import { AdminRefreshButton } from '../components/AdminRefreshButton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { adminOrdersApi } from '../api/admin-orders.api'
import { fmtUzs, fmtDateTimeShort, fmtUserName, fmtProductType } from '../utils/admin-formatters'
import type { AdminOrder, PaginatedResponse } from '../types/admin.types'

const STATUS_OPTIONS = [
  { value: 'all', label: 'All Failed' },
  { value: 'FAILED', label: 'Failed' },
  { value: 'REFUND_REQUIRED', label: 'Refund Required' },
]

export function AdminFailedOrdersPage() {
  const [result, setResult] = useState<PaginatedResponse<AdminOrder>>({
    data: [],
    meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState('all')
  const [page, setPage] = useState(1)

  const load = useCallback(async (p = page) => {
    setLoading(true)
    setError(null)
    try {
      const queries = status === 'all'
        ? [
            adminOrdersApi.getAll({ page: p, limit: 10, status: 'FAILED' }),
            adminOrdersApi.getAll({ page: p, limit: 10, status: 'REFUND_REQUIRED' }),
          ]
        : [adminOrdersApi.getAll({ page: p, limit: 20, status })]

      const results = await Promise.allSettled(queries)
      const combined: AdminOrder[] = []
      let total = 0

      for (const r of results) {
        if (r.status === 'fulfilled') {
          combined.push(...r.value.data)
          total += r.value.meta.total
        }
      }

      combined.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())

      setResult({
        data: combined,
        meta: { page: p, limit: 20, total, totalPages: Math.ceil(total / 20) },
      })
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load orders')
    } finally {
      setLoading(false)
    }
  }, [page, status])

  useEffect(() => { load() }, [page, status])

  const columns: AdminColumn<AdminOrder>[] = [
    {
      key: 'orderNumber',
      header: 'Order',
      render: (o) => (
        <span className="font-mono text-xs text-zinc-300 whitespace-nowrap">{o.orderNumber}</span>
      ),
    },
    {
      key: 'user',
      header: 'Customer',
      render: (o) => (
        <div>
          <p className="text-sm text-zinc-200">{fmtUserName(o.user)}</p>
          {o.user?.username && <p className="text-xs text-zinc-600">@{o.user.username}</p>}
        </div>
      ),
    },
    {
      key: 'product',
      header: 'Product',
      render: (o) => (
        <div>
          <p className="text-sm text-zinc-200">{o.product?.title ?? '—'}</p>
          <p className="text-xs text-zinc-600">{fmtProductType(o.product?.type)}</p>
        </div>
      ),
    },
    {
      key: 'amount',
      header: 'Amount',
      render: (o) => (
        <span className="text-sm font-medium text-white tabular-nums whitespace-nowrap">
          {fmtUzs(o.totalAmountUzs)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (o) => <AdminStatusBadge status={o.status} type="order" />,
    },
    {
      key: 'failedReason',
      header: 'Reason',
      render: (o) => (
        <span className="text-xs text-red-400 max-w-[180px] truncate block">
          {o.failedReason ?? '—'}
        </span>
      ),
    },
    {
      key: 'createdAt',
      header: 'Created',
      render: (o) => <span className="text-xs text-zinc-500 whitespace-nowrap">{fmtDateTimeShort(o.createdAt)}</span>,
    },
    {
      key: 'actions',
      header: '',
      width: '48px',
      render: (o) => (
        <Link
          to={`/admin/orders/${o.id}`}
          className="text-zinc-600 hover:text-primary transition-colors"
        >
          <ExternalLink size={14} />
        </Link>
      ),
    },
  ]

  return (
    <div className="p-6">
      <AdminPageHeader
        title="Failed Orders"
        description={
          <span className="flex items-center gap-1.5">
            <AlertTriangle size={13} className="text-red-400" />
            <span>{result.meta.total} orders requiring attention</span>
          </span>
        }
        actions={<AdminRefreshButton onClick={() => load(page)} loading={loading} />}
      />

      <div className="flex gap-3 mb-6">
        <Select value={status} onValueChange={(v: string) => { setStatus(v); setPage(1) }}>
          <SelectTrigger className="w-[180px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUS_OPTIONS.map((o) => (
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
        emptyTitle="No failed orders"
        emptyDescription="Everything is running smoothly"
        pagination={result.meta}
        onPageChange={(p) => setPage(p)}
      />
    </div>
  )
}
