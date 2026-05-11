import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { AdminStatusBadge } from '../components/AdminStatusBadge'
import { AdminConfirmDialog } from '../components/AdminConfirmDialog'
import { AdminLoadingState } from '../components/AdminLoadingState'
import { AdminErrorState } from '../components/AdminErrorState'
import { AdminJsonViewer } from '../components/AdminJsonViewer'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { adminOrdersApi } from '../api/admin-orders.api'
import { fmtUzsFull, fmtDateTime, fmtUserName, fmtProductType, fmtProvider } from '../utils/admin-formatters'
import type { AdminOrder } from '../types/admin.types'
import { toast } from 'sonner'

const UPDATABLE_STATUSES = [
  'PENDING_PAYMENT', 'PROCESSING', 'PAID', 'FULFILLING',
  'COMPLETED', 'FAILED', 'REFUND_REQUIRED', 'CANCELLED', 'REFUNDED',
]

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 border-b border-zinc-800 last:border-0">
      <span className="text-sm text-zinc-500 flex-shrink-0 w-36">{label}</span>
      <span className="text-sm text-zinc-200 text-right">{value}</span>
    </div>
  )
}

export function AdminOrderDetailPage() {
  const { id } = useParams<{ id: string }>()
  const [order, setOrder] = useState<AdminOrder | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [newStatus, setNewStatus] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [updating, setUpdating] = useState(false)

  const load = async () => {
    if (!id) return
    setLoading(true)
    setError(null)
    try {
      const data = await adminOrdersApi.getById(id)
      setOrder(data)
      setNewStatus(data.status)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load order')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [id])

  const handleStatusUpdate = async () => {
    if (!id || !newStatus || newStatus === order?.status) return
    setUpdating(true)
    try {
      const updated = await adminOrdersApi.updateStatus(id, newStatus)
      setOrder(updated)
      toast.success(`Status updated to ${newStatus}`)
      setConfirmOpen(false)
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Update failed')
    } finally {
      setUpdating(false)
    }
  }

  if (loading) return <div className="p-6"><AdminLoadingState rows={8} /></div>
  if (error || !order) return <div className="p-6"><AdminErrorState message={error ?? 'Order not found'} onRetry={load} /></div>

  const latestTxn = order.transactions?.[0]
  const latestFulfillment = order.fulfillmentLogs?.[0]

  return (
    <div className="p-6 max-w-4xl">
      <div className="flex items-center gap-3 mb-6">
        <Link to="/admin/orders">
          <Button variant="ghost" size="icon-sm">
            <ArrowLeft size={16} />
          </Button>
        </Link>
        <div>
          <h1 className="text-xl font-bold text-white">{order.orderNumber}</h1>
          <p className="text-sm text-zinc-500">Order Details</p>
        </div>
        <AdminStatusBadge status={order.status} type="order" className="ml-2" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Main info */}
        <div className="lg:col-span-2 space-y-5">
          <Card>
            <CardHeader><CardTitle>Order Info</CardTitle></CardHeader>
            <CardContent>
              <DetailRow label="Order Number" value={<span className="font-mono text-xs">{order.orderNumber}</span>} />
              <DetailRow label="Status" value={<AdminStatusBadge status={order.status} type="order" />} />
              <DetailRow label="Total" value={<span className="font-bold">{fmtUzsFull(order.totalAmountUzs)}</span>} />
              <DetailRow label="Created" value={fmtDateTime(order.createdAt)} />
              {order.paidAt && <DetailRow label="Paid At" value={fmtDateTime(order.paidAt)} />}
              {order.fulfilledAt && <DetailRow label="Fulfilled At" value={fmtDateTime(order.fulfilledAt)} />}
              {order.failedReason && <DetailRow label="Failure Reason" value={<span className="text-red-400">{order.failedReason}</span>} />}
            </CardContent>
          </Card>

          {latestTxn && (
            <Card>
              <CardHeader><CardTitle>Payment</CardTitle></CardHeader>
              <CardContent>
                <DetailRow label="Provider" value={fmtProvider(latestTxn.provider)} />
                <DetailRow label="Status" value={<AdminStatusBadge status={latestTxn.status} type="payment" />} />
                <DetailRow label="Amount" value={fmtUzsFull(latestTxn.amount ?? latestTxn.amountUzs)} />
                {latestTxn.providerTransactionId && (
                  <DetailRow label="Provider TX ID" value={<span className="font-mono text-xs">{latestTxn.providerTransactionId}</span>} />
                )}
                <DetailRow label="Updated" value={fmtDateTime(latestTxn.updatedAt)} />
              </CardContent>
            </Card>
          )}

          {latestFulfillment && (
            <Card>
              <CardHeader><CardTitle>Fulfillment</CardTitle></CardHeader>
              <CardContent>
                <DetailRow label="Type" value={fmtProductType(latestFulfillment.type)} />
                <DetailRow label="Status" value={<AdminStatusBadge status={latestFulfillment.status} type="fulfillment" />} />
                <DetailRow label="Attempts" value={`${latestFulfillment.attemptNumber} / ${latestFulfillment.maxAttempts}`} />
                {latestFulfillment.errorMessage && (
                  <DetailRow label="Error" value={<span className="text-red-400 text-xs">{latestFulfillment.errorMessage}</span>} />
                )}
                <DetailRow label="Updated" value={fmtDateTime(latestFulfillment.updatedAt)} />
                <div className="mt-3">
                  <Link to={`/admin/fulfillments/${latestFulfillment.id}`}>
                    <Button variant="outline" size="sm">View Fulfillment Detail</Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Side panel */}
        <div className="space-y-5">
          <Card>
            <CardHeader><CardTitle>Customer</CardTitle></CardHeader>
            <CardContent>
              <DetailRow label="Name" value={fmtUserName(order.user)} />
              {order.user?.username && <DetailRow label="Username" value={`@${order.user.username}`} />}
              <DetailRow label="Telegram ID" value={<span className="font-mono text-xs">{order.user?.telegramId}</span>} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Product</CardTitle></CardHeader>
            <CardContent>
              <DetailRow label="Name" value={order.product?.title ?? '—'} />
              <DetailRow label="Type" value={fmtProductType(order.product?.type)} />
              <DetailRow label="Price" value={fmtUzsFull(order.product?.priceUzs)} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Update Status</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <Select value={newStatus} onValueChange={setNewStatus}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {UPDATABLE_STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                className="w-full"
                size="sm"
                disabled={newStatus === order.status || updating}
                onClick={() => setConfirmOpen(true)}
              >
                {updating && <Loader2 size={14} className="animate-spin" />}
                Apply Status
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Raw data */}
      <div className="mt-5">
        <AdminJsonViewer data={order} title="Raw Order Data" />
      </div>

      <AdminConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Update Order Status"
        description={`Change status from "${order.status}" to "${newStatus}"? This action may trigger side effects.`}
        confirmLabel="Update Status"
        loading={updating}
        onConfirm={handleStatusUpdate}
      />
    </div>
  )
}
