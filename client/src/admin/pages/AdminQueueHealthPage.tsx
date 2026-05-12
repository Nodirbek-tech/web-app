import { useEffect, useState } from 'react'
import { Database, Activity, CheckCircle2, XCircle, RefreshCw } from 'lucide-react'
import { AdminPageHeader } from '../components/AdminPageHeader'
import { AdminRefreshButton } from '../components/AdminRefreshButton'
import { AdminErrorState } from '../components/AdminErrorState'
import { AdminHealthDot } from '../components/AdminStatusBadge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { adminQueuesApi, type QueueHealthData } from '../api/admin-queues.api'
import { fmtDateTime } from '../utils/admin-formatters'

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 border-b border-zinc-800 last:border-0">
      <span className="text-sm text-zinc-500 flex-shrink-0 w-40">{label}</span>
      <span className="text-sm text-zinc-200 text-right">{value}</span>
    </div>
  )
}

function CountBadge({ label, value, highlight }: { label: string; value: number; highlight?: boolean }) {
  return (
    <div className={`flex flex-col items-center p-3 rounded-lg border ${
      highlight && value > 0
        ? 'border-red-500/30 bg-red-950/20'
        : 'border-zinc-800 bg-zinc-900'
    }`}>
      <span className={`text-xl font-bold tabular-nums ${
        highlight && value > 0 ? 'text-red-400' : 'text-zinc-200'
      }`}>{value}</span>
      <span className="text-xs text-zinc-500 mt-0.5">{label}</span>
    </div>
  )
}

export function AdminQueueHealthPage() {
  const [data, setData] = useState<QueueHealthData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await adminQueuesApi.getHealth()
      setData(result)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load queue health')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const redisHealthy = data?.redis.status === 'healthy'
  const allQueuesHealthy = data?.queues.every((q) => q.status === 'healthy') ?? false
  const overallHealthy = redisHealthy && allQueuesHealthy

  return (
    <div className="p-6">
      <AdminPageHeader
        title="Queue Health"
        description="Redis connectivity and BullMQ queue status"
        actions={<AdminRefreshButton onClick={load} loading={loading} />}
      />

      {error && !data && (
        <AdminErrorState message={error} onRetry={load} />
      )}

      {/* Overall status banner */}
      {data && (
        <div className={`flex items-center gap-3 p-4 rounded-xl border mb-6 ${
          overallHealthy
            ? 'bg-emerald-500/10 border-emerald-500/20'
            : 'bg-red-500/10 border-red-500/20'
        }`}>
          {overallHealthy
            ? <CheckCircle2 size={18} className="text-emerald-400" />
            : <XCircle size={18} className="text-red-400" />}
          <div>
            <p className={`text-sm font-semibold ${overallHealthy ? 'text-emerald-400' : 'text-red-400'}`}>
              {overallHealthy ? 'Redis and all queues are healthy' : 'One or more components are unhealthy'}
            </p>
            <p className="text-xs text-zinc-500">
              Last checked {fmtDateTime(data.timestamp)}
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

        {/* Redis status card */}
        {data && (
          <Card className={!redisHealthy ? 'border-red-500/30' : undefined}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Database size={16} className="text-primary" />
                Redis
              </CardTitle>
            </CardHeader>
            <CardContent>
              <InfoRow
                label="Status"
                value={
                  <span className={`flex items-center gap-1.5 font-semibold ${redisHealthy ? 'text-emerald-400' : 'text-red-400'}`}>
                    <AdminHealthDot healthy={redisHealthy} />
                    {data.redis.status}
                  </span>
                }
              />
              <InfoRow label="Host" value={<span className="font-mono text-xs">{data.redis.host}</span>} />
              <InfoRow label="Port" value={<span className="font-mono text-xs">{data.redis.port}</span>} />
              {!redisHealthy && (
                <div className="mt-3 p-3 rounded-lg bg-red-500/10 border border-red-500/20">
                  <p className="text-xs text-red-400">
                    Redis is not reachable. Check that Redis is running on {data.redis.host}:{data.redis.port} and that REDIS_HOST/REDIS_PORT are correct in your environment.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Queue cards */}
        {data?.queues.map((queue) => {
          const qHealthy = queue.status === 'healthy'
          return (
            <Card key={queue.name} className={!qHealthy ? 'border-red-500/30' : undefined}>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <Activity size={16} className="text-zinc-400" />
                    Queue: <span className="font-mono text-primary">{queue.name}</span>
                  </span>
                  <span className={`flex items-center gap-1.5 text-sm font-semibold ${qHealthy ? 'text-emerald-400' : 'text-red-400'}`}>
                    <AdminHealthDot healthy={qHealthy} />
                    {queue.status}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {qHealthy ? (
                  <div className="grid grid-cols-3 gap-2">
                    <CountBadge label="Waiting" value={queue.counts.waiting} />
                    <CountBadge label="Active" value={queue.counts.active} />
                    <CountBadge label="Delayed" value={queue.counts.delayed} />
                    <CountBadge label="Completed" value={queue.counts.completed} />
                    <CountBadge label="Failed" value={queue.counts.failed} highlight />
                    <CountBadge label="Paused" value={queue.counts.paused} />
                  </div>
                ) : (
                  <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20">
                    <p className="text-xs text-red-400">Queue is unreachable — Redis connection required.</p>
                  </div>
                )}
              </CardContent>
            </Card>
          )
        })}

        {/* Loading skeleton */}
        {loading && !data && (
          <>
            {[0, 1].map((i) => (
              <div key={i} className="rounded-xl border border-zinc-800 bg-zinc-900 p-5 h-48 animate-pulse" />
            ))}
          </>
        )}
      </div>

      {/* Timestamp footer */}
      {data && (
        <div className="mt-6 flex items-center gap-2 text-xs text-zinc-600">
          <RefreshCw size={12} />
          <span>Last refreshed: {fmtDateTime(data.timestamp)}</span>
        </div>
      )}
    </div>
  )
}
