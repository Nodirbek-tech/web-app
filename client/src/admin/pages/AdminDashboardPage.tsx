import { useEffect, useState, useCallback, useRef } from 'react'
import { Link } from 'react-router-dom'
import {
  ShoppingCart, CreditCard, Package, CheckCircle2,
  AlertTriangle, Clock, XCircle, Star, ArrowRight, Wifi, WifiOff,
} from 'lucide-react'
import { AdminPageHeader } from '../components/AdminPageHeader'
import { AdminStatCard } from '../components/AdminStatCard'
import { AdminStatusBadge } from '../components/AdminStatusBadge'
import { AdminRefreshButton } from '../components/AdminRefreshButton'
import { useAdminRealtime } from '../hooks/useAdminRealtime'
import { adminOrdersApi } from '../api/admin-orders.api'
import { adminPaymentsApi } from '../api/admin-payments.api'
import { adminFulfillmentsApi } from '../api/admin-fulfillments.api'
import { adminTelegramApi } from '../api/admin-telegram.api'
import { fmtUzs, fmtDateTime, fmtUserName } from '../utils/admin-formatters'
import { RealtimeEvent, RealtimeEventType } from '@/lib/realtime/realtimeTypes'
import type { AdminOrder, AdminFulfillment } from '../types/admin.types'

interface DashStats {
  totalOrders: number
  paidOrders: number
  completedOrders: number
  failedOrders: number
  totalPayments: number
  pendingPayments: number
  failedFulfillments: number
  telegramHealthy: boolean | null
  allProvidersHealthy: boolean | null
}

export function AdminDashboardPage() {
  const [stats, setStats] = useState<DashStats | null>(null)
  const [recentFailed, setRecentFailed] = useState<AdminOrder[]>([])
  const [recentPayments, setRecentPayments] = useState<AdminOrder[]>([])
  const [failedFulfillments, setFailedFulfillments] = useState<AdminFulfillment[]>([])
  const [loading, setLoading] = useState(true)
  // Debounce stats refreshes triggered by realtime events
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [orders, payments, fulfillments, telegramHealth, providerHealth] = await Promise.allSettled([
        adminOrdersApi.getAll({ limit: 100 }),
        adminPaymentsApi.getAll({ limit: 100 }),
        adminFulfillmentsApi.getAll({ limit: 50 }),
        adminTelegramApi.getHealth(),
        adminPaymentsApi.getProvidersHealth(),
      ])

      const orderList = orders.status === 'fulfilled' ? orders.value.data : []
      const paymentList = payments.status === 'fulfilled' ? payments.value.data : []
      const fulfillList = fulfillments.status === 'fulfilled' ? fulfillments.value.data : []

      setStats({
        totalOrders: orderList.length,
        paidOrders: orderList.filter((o) => o.status === 'PAID').length,
        completedOrders: orderList.filter((o) => o.status === 'COMPLETED').length,
        failedOrders: orderList.filter((o) => ['FAILED', 'REFUND_REQUIRED'].includes(o.status)).length,
        totalPayments: paymentList.length,
        pendingPayments: paymentList.filter((p) => p.status === 'PENDING').length,
        failedFulfillments: fulfillList.filter((f) => ['FAILED', 'MAX_RETRIES_EXCEEDED'].includes(f.status)).length,
        telegramHealthy: telegramHealth.status === 'fulfilled' ? telegramHealth.value.status === 'HEALTHY' : null,
        allProvidersHealthy: providerHealth.status === 'fulfilled' ? providerHealth.value.allHealthy : null,
      })

      setRecentFailed(orderList.filter((o) => ['FAILED', 'REFUND_REQUIRED'].includes(o.status)).slice(0, 5))
      setRecentPayments(orderList.filter((o) => o.status !== 'PENDING_PAYMENT').slice(0, 5))
      setFailedFulfillments(fulfillList.filter((f) => ['FAILED', 'MAX_RETRIES_EXCEEDED'].includes(f.status)).slice(0, 5))
    } finally {
      setLoading(false)
    }
  }, [])

  const handleRealtimeEvent = useCallback((event: RealtimeEvent) => {
    if (event.type === RealtimeEventType.ADMIN_STATS_UPDATED) {
      // Debounce: wait 2s after last event before reloading to batch rapid updates
      if (refreshTimer.current) clearTimeout(refreshTimer.current)
      refreshTimer.current = setTimeout(() => load(), 2_000)
    }
  }, [load])

  const { realtimeStatus } = useAdminRealtime({
    onEvent: handleRealtimeEvent,
    pollFn: load,
  })

  useEffect(() => { load() }, [load])

  const statusBadge = realtimeStatus === 'connected'
    ? <span className="flex items-center gap-1 text-xs text-emerald-400"><Wifi size={11} /> Live</span>
    : realtimeStatus === 'reconnecting'
    ? <span className="flex items-center gap-1 text-xs text-amber-400"><WifiOff size={11} /> Reconnecting</span>
    : null

  return (
    <div className="p-6">
      <AdminPageHeader
        title="Dashboard"
        description={
          <span className="flex items-center gap-3">
            <span>Real-time overview of StarPay operations</span>
            {statusBadge}
          </span>
        }
        actions={<AdminRefreshButton onClick={load} loading={loading} />}
      />

      {/* Stats grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <AdminStatCard title="Total Orders" value={stats?.totalOrders ?? '—'} icon={<ShoppingCart size={15} />} loading={loading} />
        <AdminStatCard title="Completed" value={stats?.completedOrders ?? '—'} color="success" icon={<CheckCircle2 size={15} />} loading={loading} />
        <AdminStatCard title="Failed Orders" value={stats?.failedOrders ?? '—'} color="danger" icon={<XCircle size={15} />} loading={loading} />
        <AdminStatCard title="Paid Orders" value={stats?.paidOrders ?? '—'} color="info" icon={<CreditCard size={15} />} loading={loading} />
        <AdminStatCard title="Total Payments" value={stats?.totalPayments ?? '—'} icon={<CreditCard size={15} />} loading={loading} />
        <AdminStatCard title="Pending Payments" value={stats?.pendingPayments ?? '—'} color="warning" icon={<Clock size={15} />} loading={loading} />
        <AdminStatCard title="Failed Fulfillments" value={stats?.failedFulfillments ?? '—'} color="danger" icon={<Package size={15} />} loading={loading} />
        <AdminStatCard
          title="System Health"
          value={stats?.telegramHealthy == null ? '—' : stats.telegramHealthy && stats.allProvidersHealthy ? '✓ Healthy' : '⚠ Issues'}
          color={stats?.telegramHealthy && stats?.allProvidersHealthy ? 'success' : 'warning'}
          icon={<Star size={15} />}
          loading={loading}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Failed Orders */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800">
            <div className="flex items-center gap-2">
              <AlertTriangle size={15} className="text-red-400" />
              <h3 className="text-sm font-semibold text-white">Failed Orders</h3>
            </div>
            <Link to="/admin/failed-orders" className="text-xs text-primary hover:underline flex items-center gap-1">
              View all <ArrowRight size={11} />
            </Link>
          </div>
          <div className="divide-y divide-zinc-800">
            {recentFailed.length === 0 ? (
              <p className="text-sm text-zinc-600 text-center py-8">No failed orders</p>
            ) : (
              recentFailed.map((order) => (
                <Link
                  key={order.id}
                  to={`/admin/orders/${order.id}`}
                  className="flex items-center justify-between px-5 py-3 hover:bg-zinc-800/50 transition-colors"
                >
                  <div>
                    <p className="text-sm font-medium text-zinc-200">{order.orderNumber}</p>
                    <p className="text-xs text-zinc-500">{fmtUserName(order.user)}</p>
                  </div>
                  <div className="text-right">
                    <AdminStatusBadge status={order.status} type="order" />
                    <p className="text-xs text-zinc-600 mt-1">{fmtUzs(order.totalAmountUzs)}</p>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>

        {/* Recent Payments */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800">
            <div className="flex items-center gap-2">
              <CreditCard size={15} className="text-primary" />
              <h3 className="text-sm font-semibold text-white">Recent Activity</h3>
            </div>
            <Link to="/admin/orders" className="text-xs text-primary hover:underline flex items-center gap-1">
              View all <ArrowRight size={11} />
            </Link>
          </div>
          <div className="divide-y divide-zinc-800">
            {recentPayments.length === 0 ? (
              <p className="text-sm text-zinc-600 text-center py-8">No recent orders</p>
            ) : (
              recentPayments.map((order) => (
                <Link
                  key={order.id}
                  to={`/admin/orders/${order.id}`}
                  className="flex items-center justify-between px-5 py-3 hover:bg-zinc-800/50 transition-colors"
                >
                  <div>
                    <p className="text-sm font-medium text-zinc-200">{order.orderNumber}</p>
                    <p className="text-xs text-zinc-500">{fmtDateTime(order.createdAt)}</p>
                  </div>
                  <div className="text-right">
                    <AdminStatusBadge status={order.status} type="order" />
                    <p className="text-xs text-zinc-600 mt-1">{fmtUzs(order.totalAmountUzs)}</p>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>

        {/* Failed Fulfillments */}
        {failedFulfillments.length > 0 && (
          <div className="rounded-xl border border-red-500/20 bg-red-950/10 overflow-hidden lg:col-span-2">
            <div className="flex items-center justify-between px-5 py-4 border-b border-red-500/20">
              <div className="flex items-center gap-2">
                <Package size={15} className="text-red-400" />
                <h3 className="text-sm font-semibold text-red-300">Failed Fulfillments Requiring Attention</h3>
              </div>
              <Link to="/admin/fulfillments" className="text-xs text-primary hover:underline flex items-center gap-1">
                View all <ArrowRight size={11} />
              </Link>
            </div>
            <div className="divide-y divide-red-500/10">
              {failedFulfillments.map((f) => (
                <Link
                  key={f.id}
                  to={`/admin/fulfillments/${f.id}`}
                  className="flex items-center justify-between px-5 py-3 hover:bg-red-500/5 transition-colors"
                >
                  <div>
                    <p className="text-sm font-medium text-zinc-200 font-mono">{f.orderId.slice(0, 12)}…</p>
                    <p className="text-xs text-zinc-500">{f.type} · Attempt {f.attemptNumber}/{f.maxAttempts}</p>
                    {f.errorMessage && <p className="text-xs text-red-400 mt-0.5 truncate max-w-[240px]">{f.errorMessage}</p>}
                  </div>
                  <AdminStatusBadge status={f.status} type="fulfillment" />
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
