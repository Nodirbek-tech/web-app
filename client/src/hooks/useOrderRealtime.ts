import { useEffect, useRef, useState } from 'react'
import { SseClient } from '@/lib/realtime/sseClient'
import { createPollingFallback } from '@/lib/realtime/pollingFallback'
import { RealtimeEvent, RealtimeEventType, SseStatus } from '@/lib/realtime/realtimeTypes'

const FALLBACK_POLL_MS = Number(import.meta.env.VITE_REALTIME_FALLBACK_POLLING_MS) || 5_000
const ENABLED = import.meta.env.VITE_REALTIME_ENABLED !== 'false'

const TERMINAL_STATUSES = new Set(['COMPLETED', 'FAILED', 'CANCELLED', 'REFUNDED', 'REFUND_REQUIRED'])

interface UseOrderRealtimeOptions {
  orderNumber: string | undefined
  onEvent: (event: RealtimeEvent) => void
  pollFn: () => Promise<void>
}

export function useOrderRealtime({ orderNumber, onEvent, pollFn }: UseOrderRealtimeOptions) {
  const [status, setStatus] = useState<SseStatus>('disconnected')
  const clientRef = useRef<SseClient | null>(null)
  const pollingRef = useRef(createPollingFallback(pollFn, FALLBACK_POLL_MS))

  // Keep pollFn ref fresh without reconnecting SSE
  useEffect(() => {
    pollingRef.current = createPollingFallback(pollFn, FALLBACK_POLL_MS)
  }, [pollFn])

  useEffect(() => {
    if (!orderNumber || !ENABLED) return

    const url = `/api/v1/realtime/orders/${encodeURIComponent(orderNumber)}`

    const client = new SseClient({
      url,
      onEvent: (event) => {
        onEvent(event)
        // Stop polling now that SSE is delivering events
        pollingRef.current.stop()
        // Stop stream on terminal order status
        if (
          event.type === RealtimeEventType.ORDER_STATUS_CHANGED &&
          typeof event.payload.status === 'string' &&
          TERMINAL_STATUSES.has(event.payload.status)
        ) {
          client.disconnect()
          setStatus('disconnected')
        }
      },
      onStatusChange: (s) => {
        setStatus(s)
        if (s === 'reconnecting' || s === 'disconnected') {
          pollingRef.current.start()
        } else if (s === 'connected') {
          pollingRef.current.stop()
        }
      },
    })

    clientRef.current = client
    client.connect()

    return () => {
      client.disconnect()
      pollingRef.current.stop()
      clientRef.current = null
    }
  }, [orderNumber])

  return { realtimeStatus: status }
}
