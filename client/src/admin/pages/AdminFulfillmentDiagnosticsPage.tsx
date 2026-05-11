import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, CheckCircle, XCircle, Clock, Loader2, AlertTriangle } from 'lucide-react'
import { AdminLoadingState } from '../components/AdminLoadingState'
import { AdminErrorState } from '../components/AdminErrorState'
import { AdminStatusBadge } from '../components/AdminStatusBadge'
import { AdminJsonViewer } from '../components/AdminJsonViewer'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { adminFulfillmentsApi } from '../api/admin-fulfillments.api'
import { fmtDateTime } from '../utils/admin-formatters'
import type { AdminFulfillmentDiagnostics } from '../types/admin.types'

const ATTEMPT_STATUS_COLOR: Record<string, string> = {
  DELIVERED: 'bg-green-500/15 text-green-400 border-green-500/20',
  DELIVERING: 'bg-blue-500/15 text-blue-400 border-blue-500/20',
  QUEUED: 'bg-zinc-700/50 text-zinc-400 border-zinc-600/20',
  VALIDATING_RECIPIENT: 'bg-blue-500/15 text-blue-400 border-blue-500/20',
  READY_FOR_DELIVERY: 'bg-blue-500/15 text-blue-400 border-blue-500/20',
  DELIVERY_PENDING_CONFIRMATION: 'bg-amber-500/15 text-amber-400 border-amber-500/20',
  FAILED_RETRYABLE: 'bg-amber-500/15 text-amber-400 border-amber-500/20',
  FAILED_FINAL: 'bg-red-500/15 text-red-400 border-red-500/20',
  RECONCILIATION_REQUIRED: 'bg-purple-500/15 text-purple-400 border-purple-500/20',
  MANUAL_REVIEW_REQUIRED: 'bg-purple-500/15 text-purple-400 border-purple-500/20',
  CANCELLED: 'bg-zinc-700/50 text-zinc-500 border-zinc-600/20',
}

const EVENT_ICON: Record<string, React.ReactNode> = {
  DELIVERY_CONFIRMED: <CheckCircle size={13} className="text-green-400" />,
  DELIVERY_FAILED: <XCircle size={13} className="text-red-400" />,
  MAX_RETRIES_EXCEEDED: <XCircle size={13} className="text-red-400" />,
  DELIVERY_TIMEOUT: <AlertTriangle size={13} className="text-amber-400" />,
  RETRY_SCHEDULED: <Clock size={13} className="text-amber-400" />,
  MANUAL_REVIEW_REQUESTED: <AlertTriangle size={13} className="text-purple-400" />,
}

export function AdminFulfillmentDiagnosticsPage() {
  const { orderId } = useParams<{ orderId: string }>()
  const [data, setData] = useState<AdminFulfillmentDiagnostics | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    if (!orderId) return
    setLoading(true)
    setError(null)
    try {
      setData(await adminFulfillmentsApi.getDiagnostics(orderId))
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load diagnostics')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [orderId])

  if (loading) return <div className="p-6"><AdminLoadingState rows={10} /></div>
  if (error || !data) return <div className="p-6"><AdminErrorState message={error ?? 'Not found'} onRetry={load} /></div>

  return (
    <div className="p-6 max-w-5xl space-y-6">
      <div className="flex items-center gap-3">
        <Link to="/admin/fulfillments">
          <Button variant="ghost" size="icon-sm"><ArrowLeft size={16} /></Button>
        </Link>
        <div>
          <h1 className="text-xl font-bold text-white">Fulfillment Diagnostics</h1>
          <p className="text-sm text-zinc-500 font-mono">{data.order.orderNumber}</p>
        </div>
        <AdminStatusBadge status={data.order.status} type="order" className="ml-2" />
      </div>

      {/* Order summary */}
      <Card>
        <CardHeader><CardTitle className="text-sm">Order</CardTitle></CardHeader>
        <CardContent className="text-sm space-y-1">
          <div className="flex justify-between text-zinc-400">
            <span>Order ID</span>
            <span className="font-mono text-xs text-zinc-300">{data.order.id}</span>
          </div>
          <div className="flex justify-between text-zinc-400">
            <span>Created</span>
            <span className="text-zinc-300">{fmtDateTime(data.order.createdAt)}</span>
          </div>
          {data.order.fulfilledAt && (
            <div className="flex justify-between text-zinc-400">
              <span>Fulfilled At</span>
              <span className="text-zinc-300">{fmtDateTime(data.order.fulfilledAt)}</span>
            </div>
          )}
          {data.order.failedReason && (
            <div className="flex justify-between text-zinc-400">
              <span>Failed Reason</span>
              <span className="text-red-400 text-xs max-w-xs text-right">{data.order.failedReason}</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Delivery attempts */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Delivery Attempts ({data.deliveryAttempts.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {data.deliveryAttempts.length === 0 ? (
            <p className="text-sm text-zinc-600">No delivery attempts recorded.</p>
          ) : (
            <div className="space-y-3">
              {data.deliveryAttempts.map((attempt) => (
                <div key={attempt.id} className="rounded-lg border border-zinc-800 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-zinc-500">#{attempt.attemptNumber}</span>
                      <Badge className={`text-[11px] border ${ATTEMPT_STATUS_COLOR[attempt.status] ?? 'bg-zinc-800 text-zinc-400'}`}>
                        {attempt.status}
                      </Badge>
                    </div>
                    <span className="text-xs text-zinc-600">{attempt.provider} · {attempt.productType}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                    <span className="text-zinc-600">Recipient</span>
                    <span className="text-zinc-300 font-mono">{attempt.recipientTelegramId}</span>
                    {attempt.durationMs != null && (
                      <>
                        <span className="text-zinc-600">Duration</span>
                        <span className="text-zinc-300">{attempt.durationMs}ms</span>
                      </>
                    )}
                    {attempt.errorCode && (
                      <>
                        <span className="text-zinc-600">Error</span>
                        <span className="text-red-400">{attempt.errorCode}</span>
                      </>
                    )}
                    {attempt.externalDeliveryId && (
                      <>
                        <span className="text-zinc-600">External ID</span>
                        <span className="text-zinc-300 font-mono">{attempt.externalDeliveryId}</span>
                      </>
                    )}
                    <span className="text-zinc-600">Started</span>
                    <span className="text-zinc-300">{attempt.startedAt ? fmtDateTime(attempt.startedAt) : '—'}</span>
                    <span className="text-zinc-600">Completed</span>
                    <span className="text-zinc-300">{attempt.completedAt ? fmtDateTime(attempt.completedAt) : '—'}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Timeline */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Delivery Event Timeline ({data.timeline.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {data.timeline.length === 0 ? (
            <p className="text-sm text-zinc-600">No events recorded.</p>
          ) : (
            <div className="space-y-0">
              {data.timeline.map((event, i) => {
                const isLast = i === data.timeline.length - 1
                return (
                  <div key={event.id} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <div className="w-6 h-6 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center flex-shrink-0">
                        {EVENT_ICON[event.type] ?? <div className="w-1.5 h-1.5 rounded-full bg-zinc-500" />}
                      </div>
                      {!isLast && <div className="w-px flex-1 bg-zinc-800 my-1" />}
                    </div>
                    <div className={`pb-4 ${isLast ? 'pb-0' : ''} min-w-0`}>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-mono text-zinc-400">{event.type}</span>
                        <span className="text-[11px] text-zinc-600">{event.actorType}</span>
                      </div>
                      <p className="text-xs text-zinc-300 mt-0.5">{event.message}</p>
                      <p className="text-[11px] text-zinc-600 mt-0.5">{fmtDateTime(event.createdAt)}</p>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Fulfillment logs */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Fulfillment Logs ({data.fulfillmentLogs.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {data.fulfillmentLogs.map((log) => (
            <div key={log.id} className="flex items-center justify-between py-2 border-b border-zinc-800 last:border-0">
              <div className="flex items-center gap-3">
                <AdminStatusBadge status={log.status} type="fulfillment" />
                <span className="text-xs font-mono text-zinc-500">attempt {log.attemptNumber}/{log.maxAttempts}</span>
              </div>
              <div className="text-right">
                <p className="text-xs text-zinc-400">{log.provider}</p>
                <p className="text-[11px] text-zinc-600">{fmtDateTime(log.createdAt)}</p>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <AdminJsonViewer data={data} title="Raw Diagnostics Data" />
    </div>
  )
}
