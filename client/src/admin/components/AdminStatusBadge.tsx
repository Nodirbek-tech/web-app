import { cn } from '@/lib/utils'
import {
  getOrderStatusConfig,
  getPaymentStatusConfig,
  getFulfillmentStatusConfig,
  getProviderHealthConfig,
  COLOR_CLASSES,
} from '../utils/admin-status'

type StatusType = 'order' | 'payment' | 'fulfillment' | 'health'

interface AdminStatusBadgeProps {
  status: string
  type?: StatusType
  className?: string
}

function getConfig(status: string, type: StatusType) {
  switch (type) {
    case 'order': return getOrderStatusConfig(status)
    case 'payment': return getPaymentStatusConfig(status)
    case 'fulfillment': return getFulfillmentStatusConfig(status)
    case 'health': return getProviderHealthConfig(status)
  }
}

export function AdminStatusBadge({ status, type = 'order', className }: AdminStatusBadgeProps) {
  const config = getConfig(status, type)
  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border leading-none whitespace-nowrap',
        COLOR_CLASSES[config.color],
        className,
      )}
    >
      {config.label}
    </span>
  )
}

export function AdminHealthDot({ healthy }: { healthy: boolean }) {
  return (
    <span
      className={cn(
        'inline-block w-2 h-2 rounded-full',
        healthy ? 'bg-emerald-400' : 'bg-red-400',
      )}
    />
  )
}
