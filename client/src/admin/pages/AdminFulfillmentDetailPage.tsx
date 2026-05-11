import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, Loader2, RefreshCw } from 'lucide-react'
import { AdminStatusBadge } from '../components/AdminStatusBadge'
import { AdminLoadingState } from '../components/AdminLoadingState'
import { AdminErrorState } from '../components/AdminErrorState'
import { AdminJsonViewer } from '../components/AdminJsonViewer'
import { AdminConfirmDialog } from '../components/AdminConfirmDialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { adminFulfillmentsApi } from '../api/admin-fulfillments.api'
import { fmtDateTime, fmtProductType } from '../utils/admin-formatters'
import { isFulfillmentRetryable } from '../utils/admin-status'
import type { AdminFulfillment } from '../types/admin.types'
import { toast } from 'sonner'

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 border-b border-zinc-800 last:border-0">
      <span className="text-sm text-zinc-500 flex-shrink-0 w-44">{label}</span>
      <span className="text-sm text-zinc-200 text-right">{value}</span>
    </div>
  )
}

export function AdminFulfillmentDetailPage() {
  const { id } = useParams<{ id: string }>()
  const [fulfillment, setFulfillment] = useState<AdminFulfillment | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [retrying, setRetrying] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const load = async () => {
    if (!id) return
    setLoading(true)
    setError(null)
    try {
      const data = await adminFulfillmentsApi.getById(id)
      setFulfillment(data)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load fulfillment')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [id])

  const handleRetry = async () => {
    if (!fulfillment) return
    setRetrying(true)
    try {
      const result = await adminFulfillmentsApi.retry(fulfillment.orderId)
      setFulfillment(result.fulfillmentLog)
      toast.success('Retry triggered successfully')
      setConfirmOpen(false)
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Retry failed')
    } finally {
      setRetrying(false)
    }
  }

  if (loading) return <div className="p-6"><AdminLoadingState rows={8} /></div>
  if (error || !fulfillment) return <div className="p-6"><AdminErrorState message={error ?? 'Fulfillment not found'} onRetry={load} /></div>

  const canRetry = isFulfillmentRetryable(fulfillment.status)

  return (
    <div className="p-6 max-w-4xl">
      <div className="flex items-center gap-3 mb-6">
        <Link to="/admin/fulfillments">
          <Button variant="ghost" size="icon-sm">
            <ArrowLeft size={16} />
          </Button>
        </Link>
        <div>
          <h1 className="text-xl font-bold text-white font-mono">{fulfillment.id.slice(0, 16)}…</h1>
          <p className="text-sm text-zinc-500">Fulfillment Detail</p>
        </div>
        <AdminStatusBadge status={fulfillment.status} type="fulfillment" className="ml-2" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <Card>
            <CardHeader><CardTitle>Fulfillment Info</CardTitle></CardHeader>
            <CardContent>
              <DetailRow label="ID" value={<span className="font-mono text-xs">{fulfillment.id}</span>} />
              <DetailRow label="Type" value={fmtProductType(fulfillment.type)} />
              <DetailRow label="Status" value={<AdminStatusBadge status={fulfillment.status} type="fulfillment" />} />
              <DetailRow label="Provider" value={fulfillment.provider} />
              <DetailRow label="Attempts" value={
                <span className={fulfillment.attemptNumber >= fulfillment.maxAttempts ? 'text-red-400 font-semibold' : ''}>
                  {fulfillment.attemptNumber} / {fulfillment.maxAttempts}
                </span>
              } />
              {fulfillment.telegramUserId && (
                <DetailRow label="Telegram User ID" value={<span className="font-mono text-xs">{fulfillment.telegramUserId}</span>} />
              )}
              {fulfillment.quantity != null && (
                <DetailRow label="Stars Quantity" value={fulfillment.quantity} />
              )}
              {fulfillment.premiumMonths != null && (
                <DetailRow label="Premium Months" value={fulfillment.premiumMonths} />
              )}
              {fulfillment.providerRequestId && (
                <DetailRow label="Provider Request ID" value={<span className="font-mono text-xs">{fulfillment.providerRequestId}</span>} />
              )}
              {fulfillment.providerResponseId && (
                <DetailRow label="Provider Response ID" value={<span className="font-mono text-xs">{fulfillment.providerResponseId}</span>} />
              )}
              <DetailRow label="Created" value={fmtDateTime(fulfillment.createdAt)} />
              <DetailRow label="Updated" value={fmtDateTime(fulfillment.updatedAt)} />
              {fulfillment.startedAt && <DetailRow label="Started At" value={fmtDateTime(fulfillment.startedAt)} />}
              {fulfillment.completedAt && <DetailRow label="Completed At" value={fmtDateTime(fulfillment.completedAt)} />}
              {fulfillment.failedAt && <DetailRow label="Failed At" value={fmtDateTime(fulfillment.failedAt)} />}
            </CardContent>
          </Card>

          {(fulfillment.errorCode || fulfillment.errorMessage) && (
            <Card className="border-red-500/20">
              <CardHeader><CardTitle className="text-red-400">Error Details</CardTitle></CardHeader>
              <CardContent>
                {fulfillment.errorCode && (
                  <DetailRow label="Error Code" value={<span className="font-mono text-xs text-red-400">{fulfillment.errorCode}</span>} />
                )}
                {fulfillment.errorMessage && (
                  <DetailRow label="Error Message" value={<span className="text-red-400 text-xs">{fulfillment.errorMessage}</span>} />
                )}
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader><CardTitle>Order</CardTitle></CardHeader>
            <CardContent>
              <Link to={`/admin/orders/${fulfillment.orderId}`} className="font-mono text-xs text-primary hover:underline break-all">
                {fulfillment.orderId}
              </Link>
            </CardContent>
          </Card>

          {canRetry && (
            <Card className="border-amber-500/20">
              <CardHeader><CardTitle className="text-amber-400">Retry Fulfillment</CardTitle></CardHeader>
              <CardContent>
                <p className="text-xs text-zinc-500 mb-3">
                  This fulfillment failed. You can trigger a manual retry to attempt delivery again.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full border-amber-500/30 text-amber-400 hover:bg-amber-500/10"
                  disabled={retrying}
                  onClick={() => setConfirmOpen(true)}
                >
                  {retrying ? <Loader2 size={14} className="animate-spin mr-2" /> : <RefreshCw size={14} className="mr-2" />}
                  Retry Fulfillment
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <div className="mt-5">
        <AdminJsonViewer data={fulfillment} title="Raw Fulfillment Data" />
      </div>

      <AdminConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Retry Fulfillment"
        description={`Trigger a manual retry for this fulfillment? This will attempt to deliver ${fmtProductType(fulfillment.type)} again.`}
        confirmLabel="Retry Now"
        loading={retrying}
        onConfirm={handleRetry}
      />
    </div>
  )
}
