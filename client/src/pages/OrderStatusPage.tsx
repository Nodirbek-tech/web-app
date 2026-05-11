import { useEffect, useCallback, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Home, Share2, Wifi, WifiOff, RefreshCw, AlertCircle } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { OrderStatusCard } from '@/components/order/OrderStatusCard'
import { OrderTimeline } from '@/components/order/OrderTimeline'
import { OrderSummary } from '@/components/order/OrderSummary'
import { LoadingScreen } from '@/components/shared/LoadingScreen'
import { ErrorState } from '@/components/shared/ErrorState'
import { useOrdersStore } from '@/stores/orders.store'
import { useOrderRealtime } from '@/hooks/useOrderRealtime'
import { haptic } from '@/lib/telegram'
import { paymentsApi } from '@/api/payments.api'
import { RealtimeEvent, RealtimeEventType } from '@/lib/realtime/realtimeTypes'
import { toast } from 'sonner'
import type { PaymentStatus } from '@/types'

const TERMINAL = new Set(['COMPLETED', 'FAILED', 'CANCELLED', 'REFUNDED', 'REFUND_REQUIRED'])
const PAYMENT_FAILED_STATUSES = new Set(['FAILED', 'EXPIRED', 'CANCELLED'])

export function OrderStatusPage() {
  const { orderNumber } = useParams<{ orderNumber: string }>()
  const navigate = useNavigate()
  const { currentOrder, loading, error, fetchOrder, pollOrder } = useOrdersStore()
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus | null>(null)

  const order = currentOrder?.orderNumber === orderNumber ? currentOrder : null
  const isTerminal = order ? TERMINAL.has(order.status) : false
  const isPendingPayment = order?.status === 'PENDING_PAYMENT'
  const paymentFailed = isPendingPayment && paymentStatus != null && PAYMENT_FAILED_STATUSES.has(paymentStatus.paymentStatus ?? '')

  // Poll function used as SSE fallback
  const pollFn = useCallback(async () => {
    if (orderNumber && !isTerminal) {
      await fetchOrder(orderNumber)
    }
  }, [orderNumber, isTerminal, fetchOrder])

  const handleRealtimeEvent = useCallback((event: RealtimeEvent) => {
    if (event.type === RealtimeEventType.ORDER_STATUS_CHANGED) {
      const status = event.payload.status as string | undefined
      if (!status) return
      // Patch current order in store by re-fetching — keeps store as source of truth
      if (orderNumber) fetchOrder(orderNumber)

      if (status === 'COMPLETED') {
        haptic.success()
        toast.success('Your order is complete!')
      } else if (status === 'FAILED' || status === 'REFUND_REQUIRED') {
        haptic.error()
        toast.error(status === 'REFUND_REQUIRED' ? 'Refund required' : 'Order failed')
      }
    }
  }, [orderNumber, fetchOrder])

  const { realtimeStatus } = useOrderRealtime({
    orderNumber: isTerminal ? undefined : orderNumber,
    onEvent: handleRealtimeEvent,
    pollFn,
  })

  useEffect(() => {
    if (!orderNumber) return
    const isSameOrder = currentOrder?.orderNumber === orderNumber
    const alreadyTerminal = currentOrder && TERMINAL.has(currentOrder.status)

    if (!isSameOrder || !alreadyTerminal) {
      fetchOrder(orderNumber).then(() => {
        if (!alreadyTerminal) pollOrder(orderNumber)
      })
    }
  }, [orderNumber])

  // When order stays in PENDING_PAYMENT, check if the payment session itself expired/failed
  useEffect(() => {
    if (!orderNumber || !isPendingPayment) return
    paymentsApi.getStatus(orderNumber).then(setPaymentStatus).catch(() => {})
  }, [orderNumber, isPendingPayment])

  if (loading && !order) return <LoadingScreen message="Loading order..." />

  if (error && !order) {
    return (
      <div className="flex flex-col pb-nav">
        <PageHeader title="Order Status" showBack />
        <div className="px-4">
          <ErrorState message={error} onRetry={() => orderNumber && fetchOrder(orderNumber)} />
        </div>
      </div>
    )
  }

  if (!order) return null

  const isConnected = realtimeStatus === 'connected'
  const isReconnecting = realtimeStatus === 'reconnecting'

  return (
    <div className="flex flex-col pb-nav">
      <PageHeader
        title="Order Status"
        showBack={isTerminal}
        right={
          <button
            onClick={() => haptic.light()}
            className="w-9 h-9 rounded-xl bg-zinc-800 flex items-center justify-center"
          >
            <Share2 size={16} className="text-zinc-400" />
          </button>
        }
      />

      <div className="px-4 space-y-4">
        {paymentFailed && (
          <div className="flex items-start gap-3 p-4 rounded-xl bg-amber-500/10 border border-amber-500/20">
            <AlertCircle size={18} className="text-amber-400 mt-0.5 shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-amber-300">Payment session expired</p>
              <p className="text-xs text-zinc-400 mt-0.5">Your previous payment attempt did not complete. You can try again.</p>
            </div>
            <button
              onClick={() => { haptic.medium(); navigate('/products') }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 text-amber-300 text-xs font-semibold shrink-0 active:scale-95 transition-transform"
            >
              <RefreshCw size={12} />
              Retry
            </button>
          </div>
        )}

        <OrderStatusCard order={order} />
        <OrderTimeline
          status={order.status}
          createdAt={order.createdAt}
          updatedAt={order.updatedAt}
        />
        <OrderSummary order={order} />

        {!isTerminal && (
          <div className="flex items-center justify-center gap-2 py-3">
            {isConnected ? (
              <>
                <Wifi size={13} className="text-emerald-400" />
                <p className="text-xs text-emerald-400">Live updates active</p>
              </>
            ) : isReconnecting ? (
              <>
                <WifiOff size={13} className="text-amber-400" />
                <p className="text-xs text-amber-400">Reconnecting… polling every {Math.round(5)}s</p>
              </>
            ) : (
              <>
                <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                <p className="text-xs text-zinc-500">Checking for updates…</p>
              </>
            )}
          </div>
        )}

        {isTerminal && (
          <button
            onClick={() => { haptic.medium(); navigate('/') }}
            className="w-full flex items-center justify-center gap-2 py-4 rounded-2xl bg-zinc-800 text-white font-semibold text-sm active:scale-[0.98] transition-transform"
          >
            <Home size={16} />
            Back to Home
          </button>
        )}
      </div>
    </div>
  )
}
