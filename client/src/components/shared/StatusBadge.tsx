import { cn } from '@/lib/utils'
import type { OrderStatus, TransactionStatus } from '@/types'

type AnyStatus = OrderStatus | TransactionStatus

interface StatusBadgeProps {
  status: AnyStatus
  className?: string
}

const STATUS_CONFIG: Record<string, { label: string; className: string }> = {
  PENDING_PAYMENT: { label: 'Awaiting Payment', className: 'bg-yellow-500/15 text-yellow-400' },
  PROCESSING: { label: 'Processing', className: 'bg-blue-500/15 text-blue-400' },
  PAID: { label: 'Paid', className: 'bg-sky-500/15 text-sky-400' },
  FULFILLING: { label: 'Delivering', className: 'bg-violet-500/15 text-violet-400' },
  COMPLETED: { label: 'Completed', className: 'bg-green-500/15 text-green-400' },
  FAILED: { label: 'Failed', className: 'bg-red-500/15 text-red-400' },
  CANCELLED: { label: 'Cancelled', className: 'bg-zinc-500/15 text-zinc-400' },
  REFUNDED: { label: 'Refunded', className: 'bg-orange-500/15 text-orange-400' },
  PENDING: { label: 'Pending', className: 'bg-yellow-500/15 text-yellow-400' },
  INITIATED: { label: 'Initiated', className: 'bg-blue-500/15 text-blue-400' },
  SUCCESS: { label: 'Paid', className: 'bg-green-500/15 text-green-400' },
  EXPIRED: { label: 'Expired', className: 'bg-zinc-500/15 text-zinc-400' },
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const config = STATUS_CONFIG[status] ?? { label: status, className: 'bg-zinc-700/50 text-zinc-400' }
  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold leading-none',
        config.className,
        className,
      )}
    >
      {config.label}
    </span>
  )
}

export function StatusDot({ status }: { status: AnyStatus }) {
  const config = STATUS_CONFIG[status]
  return (
    <span
      className={cn(
        'inline-block w-2 h-2 rounded-full',
        config?.className.includes('green') ? 'bg-green-400' :
        config?.className.includes('yellow') ? 'bg-yellow-400' :
        config?.className.includes('red') ? 'bg-red-400' :
        config?.className.includes('violet') ? 'bg-violet-400' :
        config?.className.includes('blue') ? 'bg-blue-400' :
        config?.className.includes('sky') ? 'bg-sky-400' :
        'bg-zinc-500',
      )}
    />
  )
}
