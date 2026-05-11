import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, ExternalLink } from 'lucide-react'
import { AdminPageHeader } from '../components/AdminPageHeader'
import { AdminDataTable, type AdminColumn } from '../components/AdminDataTable'
import { AdminStatusBadge } from '../components/AdminStatusBadge'
import { AdminRefreshButton } from '../components/AdminRefreshButton'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { adminOrdersApi } from '../api/admin-orders.api'
import { fmtUzs, fmtDateTimeShort, fmtUserName, fmtProductType } from '../utils/admin-formatters'
import type { AdminOrder, PaginatedResponse } from '../types/admin.types'

const STATUS_OPTIONS = [
  { value: 'all', label: 'All Statuses' },
  { value: 'PENDING_PAYMENT', label: 'Awaiting Payment' },
  { value: 'PAID', label: 'Paid' },
  { value: 'FULFILLING', label: 'Fulfilling' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'FAILED', label: 'Failed' },
  { value: 'REFUND_REQUIRED', label: 'Refund Required' },
  { value: 'CANCELLED', label: 'Cancelled' },
]

export function AdminOrdersPage() {
  const navigate = useNavigate()
  const [result, setResult] = useState<PaginatedResponse<AdminOrder>>({ data: [], meta: { page: 1, limit: 20, total: 0, totalPages: 0 } })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [page, setPage] = useState(1)

  const load = useCallback(async (p = page) => {
    setLoading(true)
    setError(null)
    try {
      const data = await adminOrdersApi.getAll({
        page: p,
        limit: 20,
        ...(status !== 'all' ? { status } : {}),
        ...(search ? { search } : {}),
      })
      setResult(data)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load orders')
    } finally {
      setLoading(false)
    }
  }, [page, status, search])

  useEffect(() => { load() }, [page, status])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    setPage(1)
    load(1)
  }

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
      header: 'User',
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
      key: 'createdAt',
      header: 'Created',
      render: (o) => <span className="text-xs text-zinc-500 whitespace-nowrap">{fmtDateTimeShort(o.createdAt)}</span>,
    },
    {
      key: 'actions',
      header: '',
      width: '48px',
      render: (o) => (
        <button
          onClick={() => navigate(`/admin/orders/${o.id}`)}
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
        title="Orders"
        description={`${result.meta.total} total orders`}
        actions={<AdminRefreshButton onClick={() => load(page)} loading={loading} />}
      />

      {/* Filters */}
      <div className="flex gap-3 mb-6 flex-wrap">
        <form onSubmit={handleSearch} className="flex gap-2 flex-1 min-w-0">
          <div className="relative flex-1 min-w-0 max-w-xs">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
            <Input
              placeholder="Search order or user..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8"
            />
          </div>
        </form>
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
      </div>

      <AdminDataTable
        columns={columns}
        data={result.data}
        loading={loading}
        error={error}
        onRetry={() => load(page)}
        emptyTitle="No orders found"
        emptyDescription="Try adjusting your filters"
        pagination={result.meta}
        onPageChange={(p) => setPage(p)}
      />
    </div>
  )
}
