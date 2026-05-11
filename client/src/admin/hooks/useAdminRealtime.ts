import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { SseClient } from '@/lib/realtime/sseClient'
import { createPollingFallback, PollingFallback } from '@/lib/realtime/pollingFallback'
import { RealtimeEvent, RealtimeEventType, SseStatus } from '@/lib/realtime/realtimeTypes'
import { useAdminAuthStore } from '../stores/admin-auth.store'

const FALLBACK_POLL_MS = Number(import.meta.env.VITE_REALTIME_FALLBACK_POLLING_MS) || 5_000
const ENABLED = import.meta.env.VITE_REALTIME_ENABLED !== 'false'

interface UseAdminRealtimeOptions {
  onEvent?: (event: RealtimeEvent) => void
  pollFn?: () => Promise<void>
}

export function useAdminRealtime({ onEvent, pollFn }: UseAdminRealtimeOptions = {}) {
  const { token } = useAdminAuthStore()
  const [status, setStatus] = useState<SseStatus>('disconnected')
  const seenToastIds = useRef(new Set<string>())
  const pollingRef = useRef<PollingFallback | null>(null)

  useEffect(() => {
    if (!token || !ENABLED) return

    const url = `/api/v1/admin/realtime/events?token=${encodeURIComponent(token)}`

    if (pollFn) {
      pollingRef.current = createPollingFallback(pollFn, FALLBACK_POLL_MS)
    }

    const client = new SseClient({
      url,
      onEvent: (event) => {
        // Forward to caller
        onEvent?.(event)

        // Deduplicated toast notifications for failure events
        if (!seenToastIds.current.has(event.id)) {
          seenToastIds.current.add(event.id)
          if (seenToastIds.current.size > 200) {
            const first = seenToastIds.current.values().next().value
            if (first) seenToastIds.current.delete(first)
          }
          showAdminToast(event)
        }
      },
      onStatusChange: (s) => {
        setStatus(s)
        if (s === 'reconnecting' || s === 'disconnected') {
          pollingRef.current?.start()
        } else if (s === 'connected') {
          pollingRef.current?.stop()
        }
      },
    })

    client.connect()

    return () => {
      client.disconnect()
      pollingRef.current?.stop()
    }
  }, [token])

  return { realtimeStatus: status }
}

function showAdminToast(event: RealtimeEvent): void {
  switch (event.type) {
    case RealtimeEventType.FAILED_ORDER_CREATED:
      toast.error(`Failed order: ${event.orderNumber ?? event.payload.orderNumber ?? ''}`, {
        description: String(event.payload.failedReason ?? event.payload.status ?? ''),
        duration: 8_000,
      })
      break
    case RealtimeEventType.FAILED_PAYMENT_CREATED:
      toast.error(`Payment failed: ${event.orderNumber ?? event.payload.orderNumber ?? ''}`, {
        description: `Provider: ${String(event.payload.provider ?? '')}`,
        duration: 8_000,
      })
      break
    case RealtimeEventType.FAILED_FULFILLMENT_CREATED:
      toast.error(`Fulfillment failed: ${event.orderNumber ?? event.payload.orderNumber ?? ''}`, {
        description: `Attempt ${String(event.payload.attemptNumber ?? '')}/${String(event.payload.maxAttempts ?? '')}`,
        duration: 8_000,
      })
      break
    case RealtimeEventType.TELEGRAM_BALANCE_UPDATED: {
      const low = event.payload.lowBalance
      if (low) {
        toast.warning('Telegram Stars balance is low', { duration: 10_000 })
      }
      break
    }
    case RealtimeEventType.ADMIN_REFERRAL_REWARD_ISSUED:
      toast.success(`Referral reward: ${String(event.payload.rewardStars ?? '')} Stars → ${String(event.payload.inviterTelegramId ?? '')}`, { duration: 5_000 })
      break
    case RealtimeEventType.ADMIN_REFERRAL_FRAUD_FLAGGED:
      toast.warning(`Referral fraud flag: ${String(event.payload.reason ?? '')}`, { duration: 8_000 })
      break
    default:
      break
  }
}
