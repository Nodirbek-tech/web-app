import { RealtimeEvent, RealtimeEventType, SseStatus } from './realtimeTypes'

const HEARTBEAT_TIMEOUT_MS = 35_000
const INITIAL_BACKOFF_MS = 1_000
const MAX_BACKOFF_MS = 30_000

export interface SseClientOptions {
  url: string
  onEvent: (event: RealtimeEvent) => void
  onStatusChange: (status: SseStatus) => void
}

export class SseClient {
  private source: EventSource | null = null
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null
  private heartbeatTimer: ReturnType<typeof setTimeout> | null = null
  private backoff = INITIAL_BACKOFF_MS
  private destroyed = false
  private seenIds = new Set<string>()

  constructor(private readonly options: SseClientOptions) {}

  connect(): void {
    if (this.destroyed) return
    this.options.onStatusChange('connecting')
    this.openSource()
  }

  disconnect(): void {
    this.destroyed = true
    this.clearTimers()
    this.closeSource()
    this.options.onStatusChange('disconnected')
  }

  private openSource(): void {
    this.closeSource()

    const source = new EventSource(this.options.url)
    this.source = source

    source.onopen = () => {
      this.backoff = INITIAL_BACKOFF_MS
      this.options.onStatusChange('connected')
      this.resetHeartbeatTimer()
    }

    source.onerror = () => {
      this.closeSource()
      if (!this.destroyed) {
        this.options.onStatusChange('reconnecting')
        this.scheduleReconnect()
      }
    }

    // Listen to all named event types
    const allTypes = Object.values(RealtimeEventType)
    for (const type of allTypes) {
      source.addEventListener(type, (e: Event) => {
        const msgEvent = e as MessageEvent
        this.resetHeartbeatTimer()
        if (type === RealtimeEventType.HEARTBEAT) return

        try {
          const event: RealtimeEvent = JSON.parse(msgEvent.data as string)
          if (event.id && this.seenIds.has(event.id)) return
          if (event.id) {
            this.seenIds.add(event.id)
            // Prune old seen IDs to avoid unbounded growth
            if (this.seenIds.size > 500) {
              const first = this.seenIds.values().next().value
              if (first) this.seenIds.delete(first)
            }
          }
          this.options.onEvent(event)
        } catch {
          // ignore malformed events
        }
      })
    }
  }

  private closeSource(): void {
    if (this.source) {
      this.source.close()
      this.source = null
    }
  }

  private scheduleReconnect(): void {
    this.clearTimers()
    this.reconnectTimer = setTimeout(() => {
      if (!this.destroyed) this.openSource()
    }, this.backoff)
    this.backoff = Math.min(this.backoff * 2, MAX_BACKOFF_MS)
  }

  private resetHeartbeatTimer(): void {
    if (this.heartbeatTimer) clearTimeout(this.heartbeatTimer)
    this.heartbeatTimer = setTimeout(() => {
      if (!this.destroyed) {
        // No heartbeat received — treat as dead connection
        this.closeSource()
        this.options.onStatusChange('reconnecting')
        this.scheduleReconnect()
      }
    }, HEARTBEAT_TIMEOUT_MS)
  }

  private clearTimers(): void {
    if (this.reconnectTimer) { clearTimeout(this.reconnectTimer); this.reconnectTimer = null }
    if (this.heartbeatTimer) { clearTimeout(this.heartbeatTimer); this.heartbeatTimer = null }
  }
}
