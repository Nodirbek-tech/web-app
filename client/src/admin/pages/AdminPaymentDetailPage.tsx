import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { AdminStatusBadge } from '../components/AdminStatusBadge'
import { AdminLoadingState } from '../components/AdminLoadingState'
import { AdminErrorState } from '../components/AdminErrorState'
import { AdminJsonViewer } from '../components/AdminJsonViewer'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { adminPaymentsApi } from '../api/admin-payments.api'
import { fmtUzsFull, fmtDateTime, fmtUserName, fmtProvider } from '../utils/admin-formatters'
import type { AdminPayment, AdminWebhookLog } from '../types/admin.types'

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 border-b border-zinc-800 last:border-0">
      <span className="text-sm text-zinc-500 flex-shrink-0 w-40">{label}</span>
      <span className="text-sm text-zinc-200 text-right">{value}</span>
    </div>
  )
}

export function AdminPaymentDetailPage() {
  const { id } = useParams<{ id: string }>()
  const [payment, setPayment] = useState<AdminPayment | null>(null)
  const [webhookLogs, setWebhookLogs] = useState<AdminWebhookLog[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    if (!id) return
    setLoading(true)
    setError(null)
    try {
      const result = await adminPaymentsApi.getById(id)
      setPayment(result.payment)
      setWebhookLogs(result.webhookLogs as AdminWebhookLog[])
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load payment')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [id])

  if (loading) return <div className="p-6"><AdminLoadingState rows={8} /></div>
  if (error || !payment) return <div className="p-6"><AdminErrorState message={error ?? 'Payment not found'} onRetry={load} /></div>

  return (
    <div className="p-6 max-w-4xl">
      <div className="flex items-center gap-3 mb-6">
        <Link to="/admin/payments">
          <Button variant="ghost" size="icon-sm">
            <ArrowLeft size={16} />
          </Button>
        </Link>
        <div>
          <h1 className="text-xl font-bold text-white font-mono">{payment.id.slice(0, 16)}…</h1>
          <p className="text-sm text-zinc-500">Payment Detail</p>
        </div>
        <AdminStatusBadge status={payment.status} type="payment" className="ml-2" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <Card>
            <CardHeader><CardTitle>Transaction Info</CardTitle></CardHeader>
            <CardContent>
              <DetailRow label="Transaction ID" value={<span className="font-mono text-xs">{payment.id}</span>} />
              <DetailRow label="Provider" value={fmtProvider(payment.provider)} />
              <DetailRow label="Status" value={<AdminStatusBadge status={payment.status} type="payment" />} />
              <DetailRow label="Amount" value={<span className="font-bold">{fmtUzsFull(payment.amount ?? payment.amountUzs)}</span>} />
              <DetailRow label="Currency" value={payment.currency} />
              {payment.providerTransactionId && (
                <DetailRow label="Provider TX ID" value={<span className="font-mono text-xs">{payment.providerTransactionId}</span>} />
              )}
              {payment.providerPaymentId && (
                <DetailRow label="Provider Payment ID" value={<span className="font-mono text-xs">{payment.providerPaymentId}</span>} />
              )}
              {payment.providerRawStatus && (
                <DetailRow label="Raw Status" value={<span className="font-mono text-xs text-zinc-400">{payment.providerRawStatus}</span>} />
              )}
              {payment.retryCount !== undefined && payment.retryCount > 0 && (
                <DetailRow label="Retry Count" value={payment.retryCount} />
              )}
              <DetailRow label="Created" value={fmtDateTime(payment.createdAt)} />
              <DetailRow label="Updated" value={fmtDateTime(payment.updatedAt)} />
            </CardContent>
          </Card>

          {payment.paymentUrl && (
            <Card>
              <CardHeader><CardTitle>Payment URL</CardTitle></CardHeader>
              <CardContent>
                <p className="font-mono text-xs text-zinc-400 break-all">{payment.paymentUrl}</p>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-5">
          {payment.order && (
            <Card>
              <CardHeader><CardTitle>Order</CardTitle></CardHeader>
              <CardContent>
                <DetailRow
                  label="Order Number"
                  value={
                    <Link to={`/admin/orders/${payment.orderId}`} className="font-mono text-xs text-primary hover:underline">
                      {payment.order.orderNumber}
                    </Link>
                  }
                />
                <DetailRow label="Order Status" value={<AdminStatusBadge status={payment.order.status} type="order" />} />
                <DetailRow label="Total" value={fmtUzsFull(payment.order.totalAmountUzs)} />
                {payment.order.user && (
                  <DetailRow label="Customer" value={fmtUserName(payment.order.user)} />
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {webhookLogs.length > 0 && (
        <div className="mt-5">
          <h2 className="text-sm font-semibold text-zinc-400 mb-3">Webhook Logs ({webhookLogs.length})</h2>
          <div className="space-y-3">
            {webhookLogs.map((log) => (
              <div key={log.id} className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-mono text-zinc-400">{log.id.slice(0, 12)}…</span>
                  <div className="flex items-center gap-2">
                    {log.processed !== undefined && (
                      <span className={`text-xs px-2 py-0.5 rounded-full ${log.processed ? 'bg-emerald-500/15 text-emerald-400' : 'bg-amber-500/15 text-amber-400'}`}>
                        {log.processed ? 'Processed' : 'Unprocessed'}
                      </span>
                    )}
                    <span className="text-xs text-zinc-600">{fmtDateTime(log.createdAt)}</span>
                  </div>
                </div>
                {log.event && <p className="text-xs text-zinc-300 mb-1">Event: <span className="font-mono">{log.event}</span></p>}
                {log.error && <p className="text-xs text-red-400">Error: {log.error}</p>}
                {log.ipAddress && <p className="text-xs text-zinc-600">IP: {log.ipAddress}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mt-5">
        <AdminJsonViewer data={payment} title="Raw Payment Data" />
      </div>
    </div>
  )
}
