import { CheckCircle2, XCircle, Clock, Loader2, Star, Crown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { StatusBadge } from '@/components/shared/StatusBadge'
import type { OrderDetails } from '@/types'

interface OrderStatusCardProps {
  order: OrderDetails
}

const ICON_MAP: Record<string, React.ReactNode> = {
  COMPLETED: <CheckCircle2 size={40} className="text-success" />,
  FAILED: <XCircle size={40} className="text-error-red" />,
  CANCELLED: <XCircle size={40} className="text-zinc-400" />,
  PENDING_PAYMENT: <Clock size={40} className="text-yellow-400" />,
  PAID: <Loader2 size={40} className="text-primary animate-spin" />,
  FULFILLING: <Loader2 size={40} className="text-violet-400 animate-spin" />,
  PROCESSING: <Loader2 size={40} className="text-primary animate-spin" />,
}

const BG_MAP: Record<string, string> = {
  COMPLETED: 'bg-success/10',
  FAILED: 'bg-error-red/10',
  CANCELLED: 'bg-zinc-700/20',
  PENDING_PAYMENT: 'bg-yellow-500/10',
  PAID: 'bg-primary/10',
  FULFILLING: 'bg-violet-500/10',
  PROCESSING: 'bg-primary/10',
}

export function OrderStatusCard({ order }: OrderStatusCardProps) {
  const icon = ICON_MAP[order.status] ?? ICON_MAP.PENDING_PAYMENT
  const bg = BG_MAP[order.status] ?? BG_MAP.PENDING_PAYMENT
  const isStars = order.productType === 'TELEGRAM_STARS'

  return (
    <div className="rounded-2xl bg-zinc-900 border border-zinc-800 overflow-hidden">
      {/* Status hero */}
      <div className={cn('flex flex-col items-center py-8 px-4', bg)}>
        <div className="mb-3">{icon}</div>
        <StatusBadge status={order.status} />
        <p className="text-xs text-zinc-500 mt-2">{order.orderNumber}</p>
      </div>

      {/* Product info */}
      <div className="p-4 space-y-3">
        <div className="flex items-center gap-3">
          <div
            className={cn(
              'w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0',
              isStars ? 'bg-yellow-500/15' : 'bg-violet-500/15',
            )}
          >
            {isStars ? (
              <Star size={18} className="text-stars fill-stars" />
            ) : (
              <Crown size={18} className="text-premium fill-premium" />
            )}
          </div>
          <div>
            <p className="text-sm font-semibold text-white">{order.productName}</p>
            <p className="text-xs text-zinc-500">Qty: {order.quantity}</p>
          </div>
        </div>
      </div>
    </div>
  )
}
