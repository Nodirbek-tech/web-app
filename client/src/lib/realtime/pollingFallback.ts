export interface PollingFallback {
  start: () => void
  stop: () => void
}

export function createPollingFallback(fn: () => Promise<void>, intervalMs: number): PollingFallback {
  let timer: ReturnType<typeof setInterval> | null = null

  return {
    start() {
      if (timer !== null) return
      timer = setInterval(() => {
        fn().catch(() => { /* swallow polling errors */ })
      }, intervalMs)
    },
    stop() {
      if (timer !== null) {
        clearInterval(timer)
        timer = null
      }
    },
  }
}
