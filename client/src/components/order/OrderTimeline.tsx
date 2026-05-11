import { Check, Clock, X, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatDateTime } from '@/lib/utils'
import type { OrderStatus } from '@/types'

interface TimelineStep {
  status: OrderStatus
  label: string
  description: string
}

const TIMELINE_STEPS: TimelineStep[] = [
  { status: 'PENDING_PAYMENT', label: 'Order Created', description: 'Awaiting payment' },
  { status: 'PAID', label: 'Payment Confirmed', description: 'Payment received' },
  { status: 'FULFILLING', label: 'Processing', description: 'Delivering your purchase' },
  { status: 'COMPLETED', label: 'Delivered', description: 'Order completed' },
]

const STATUS_ORDER: Record<string, number> = {
  PENDING_PAYMENT: 0,
  PROCESSING: 1,
  PAID: 1,
  FULFILLING: 2,
  COMPLETED: 3,
  FAILED: -1,
  CANCELLED: -1,
  REFUNDED: -1,
}

export type DeliveryStage =
  | 'QUEUED'
  | 'VALIDATING_RECIPIENT'
  | 'DELIVERING'
  | 'DELIVERY_PENDING_CONFIRMATION'
  | 'DELIVERED'
  | 'FAILED'

const DELIVERY_STAGE_LABEL: Record<DeliveryStage, string> = {
  QUEUED: 'Queued for delivery',
  VALIDATING_RECIPIENT: 'Validating recipient',
  DELIVERING: 'Sending to Telegram',
  DELIVERY_PENDING_CONFIRMATION: 'Awaiting confirmation',
  DELIVERED: 'Delivery confirmed',
  FAILED: 'Delivery failed',
}

interface OrderTimelineProps {
  status: OrderStatus
  createdAt: string
  updatedAt: string
  deliveryStage?: DeliveryStage
}

export function OrderTimeline({ status, createdAt, updatedAt, deliveryStage }: OrderTimelineProps) {
  const currentStep = STATUS_ORDER[status] ?? 0
  const isFailed = ['FAILED', 'CANCELLED', 'REFUNDED'].includes(status)

  if (isFailed) {
    return (
      <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4">
        <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">Timeline</p>
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-red-500/20 flex items-center justify-center flex-shrink-0">
            <X size={14} className="text-error-red" />
          </div>
          <div>
            <p className="text-sm font-medium text-white">
              {status === 'FAILED' ? 'Payment Failed' : status === 'CANCELLED' ? 'Order Cancelled' : 'Order Refunded'}
            </p>
            <p className="text-xs text-zinc-500">{formatDateTime(updatedAt)}</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4">
      <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-4">Timeline</p>
      <div className="space-y-0">
        {TIMELINE_STEPS.map((step, i) => {
          const stepIndex = STATUS_ORDER[step.status] ?? i
          const isDone = currentStep > stepIndex
          const isCurrent = currentStep === stepIndex
          const isLast = i === TIMELINE_STEPS.length - 1

          return (
            <div key={step.status} className="flex gap-3">
              {/* Icon column */}
              <div className="flex flex-col items-center">
                <div
                  className={cn(
                    'w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 transition-all',
                    isDone ? 'bg-success' : isCurrent ? 'bg-primary' : 'bg-zinc-800',
                  )}
                >
                  {isDone ? (
                    <Check size={13} className="text-white" strokeWidth={2.5} />
                  ) : isCurrent ? (
                    <Loader2 size={13} className="text-white animate-spin" />
                  ) : (
                    <Clock size={13} className="text-zinc-600" />
                  )}
                </div>
                {!isLast && (
                  <div
                    className={cn(
                      'w-0.5 h-6 mt-1 transition-all',
                      isDone ? 'bg-success' : 'bg-zinc-800',
                    )}
                  />
                )}
              </div>

              {/* Content */}
              <div className={cn('pb-5', isLast && 'pb-0')}>
                <p
                  className={cn(
                    'text-[13px] font-semibold leading-none',
                    isDone || isCurrent ? 'text-white' : 'text-zinc-600',
                  )}
                >
                  {step.label}
                </p>
                <p
                  className={cn(
                    'text-xs mt-0.5',
                    isDone || isCurrent ? 'text-zinc-400' : 'text-zinc-700',
                  )}
                >
                  {step.description}
                  {isDone && i === 0 ? ` · ${formatDateTime(createdAt)}` : ''}
                  {isDone && i === TIMELINE_STEPS.length - 1 ? ` · ${formatDateTime(updatedAt)}` : ''}
                </p>
                {isCurrent && step.status === 'FULFILLING' && deliveryStage && (
                  <p className="text-[11px] mt-1 text-primary font-medium">
                    {DELIVERY_STAGE_LABEL[deliveryStage]}
                  </p>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
