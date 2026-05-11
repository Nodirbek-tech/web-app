import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { ClockIcon, Star, Crown, ChevronRight } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { LoadingScreen } from '@/components/shared/LoadingScreen'
import { ErrorState } from '@/components/shared/ErrorState'
import { EmptyState } from '@/components/shared/EmptyState'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { PriceDisplay } from '@/components/shared/PriceDisplay'
import { useOrdersStore } from '@/stores/orders.store'
import { useAppStore } from '@/stores/app.store'
import { haptic } from '@/lib/telegram'
import { formatTimeAgo } from '@/lib/utils'
import type { OrderDetails } from '@/types'

export function HistoryPage() {
  const navigate = useNavigate()
  const { user } = useAppStore()
  const { orders, historyLoading, error, fetchOrderHistory } = useOrdersStore()

  useEffect(() => {
    if (user) fetchOrderHistory(user.id)
  }, [user])

  return (
    <div className="flex flex-col pb-nav">
      <PageHeader title="Order History" />

      {historyLoading && orders.length === 0 ? (
        <LoadingScreen message="Loading your orders..." />
      ) : error ? (
        <div className="px-4">
          <ErrorState
            message={error}
            onRetry={() => user && fetchOrderHistory(user.id)}
          />
        </div>
      ) : orders.length === 0 ? (
        <EmptyState
          icon={<ClockIcon size={28} />}
          title="No orders yet"
          description="Your past orders will appear here once you make a purchase."
          action={
            <button
              onClick={() => { haptic.medium(); navigate('/products') }}
              className="px-5 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold active:scale-95 transition-transform"
            >
              Browse Products
            </button>
          }
        />
      ) : (
        <div className="px-4 space-y-3">
          {orders.map((order) => (
            <OrderHistoryCard
              key={order.orderNumber}
              order={order}
              onTap={() => {
                haptic.light()
                navigate(`/order/${order.orderNumber}`)
              }}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function OrderHistoryCard({ order, onTap }: { order: OrderDetails; onTap: () => void }) {
  const isStars = order.productType === 'TELEGRAM_STARS'

  return (
    <button
      onClick={onTap}
      className="w-full flex items-center gap-3 p-4 rounded-2xl bg-zinc-900 border border-zinc-800 active:scale-[0.98] transition-transform text-left"
    >
      <div
        className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
          isStars ? 'bg-yellow-500/15' : 'bg-violet-500/15'
        }`}
      >
        {isStars ? (
          <Star size={18} className="text-stars fill-stars" />
        ) : (
          <Crown size={18} className="text-premium fill-premium" />
        )}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between mb-1">
          <p className="text-[13px] font-semibold text-white truncate pr-2">{order.productName}</p>
          <PriceDisplay amountUzs={order.totalAmountUzs} size="sm" />
        </div>
        <div className="flex items-center justify-between">
          <StatusBadge status={order.status} />
          <span className="text-[11px] text-zinc-600">{formatTimeAgo(order.createdAt)}</span>
        </div>
      </div>

      <ChevronRight size={16} className="text-zinc-700 flex-shrink-0" />
    </button>
  )
}
