import { useEffect, useState, useCallback } from 'react'
import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import { AdminPageHeader } from '@/admin/components/AdminPageHeader'
import { AdminRefreshButton } from '@/admin/components/AdminRefreshButton'
import { fmtDateTime } from '@/admin/utils/admin-formatters'
import { adminReferralsApi, AdminFraudFlag } from '../api/admin-referrals.api'
import { toast } from 'sonner'

const SEVERITY_COLORS: Record<string, string> = {
  LOW: 'text-amber-400 bg-amber-500/10',
  MEDIUM: 'text-orange-400 bg-orange-500/10',
  HIGH: 'text-red-400 bg-red-500/10',
}

const STATUS_COLORS: Record<string, string> = {
  OPEN: 'text-amber-400',
  REVIEWED: 'text-blue-400',
  DISMISSED: 'text-zinc-500',
  CONFIRMED: 'text-red-400',
}

export function AdminReferralFraudPage() {
  const [rows, setRows] = useState<AdminFraudFlag[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [reviewing, setReviewing] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await adminReferralsApi.getFraudFlags({ page, limit: 20 })
      setRows(res.data)
      setTotal(res.meta.total)
    } finally {
      setLoading(false)
    }
  }, [page])

  useEffect(() => { load() }, [load])

  const handleReview = async (id: string, status: 'REVIEWED' | 'DISMISSED' | 'CONFIRMED') => {
    setReviewing(id)
    try {
      await adminReferralsApi.reviewFraudFlag(id, status)
      toast.success(`Flag marked as ${status.toLowerCase()}`)
      load()
    } catch {
      toast.error('Failed to update flag')
    } finally {
      setReviewing(null)
    }
  }

  const totalPages = Math.ceil(total / 20)

  return (
    <div className="p-6">
      <AdminPageHeader
        title="Fraud Flags"
        description={`${total} total flags`}
        actions={<AdminRefreshButton onClick={load} loading={loading} />}
      />

      <div className="space-y-3">
        {loading && rows.length === 0 ? (
          <div className="text-center py-12 text-zinc-600 text-sm">Loading…</div>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 gap-2">
            <CheckCircle2 size={32} className="text-emerald-400" />
            <p className="text-sm text-zinc-500">No fraud flags — system looks clean</p>
          </div>
        ) : rows.map((flag) => (
          <div key={flag.id} className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-2">
                  <AlertTriangle size={13} className="text-red-400 flex-shrink-0" />
                  <span className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${SEVERITY_COLORS[flag.severity] ?? 'text-zinc-400 bg-zinc-700'}`}>
                    {flag.severity}
                  </span>
                  <span className={`text-[11px] font-medium ${STATUS_COLORS[flag.status] ?? 'text-zinc-400'}`}>{flag.status}</span>
                </div>
                <p className="text-sm text-zinc-200">{flag.reason}</p>
                {flag.inviterUserId && <p className="text-xs text-zinc-500 mt-1">Inviter ID: {flag.inviterUserId}</p>}
                {flag.invitedUserId && <p className="text-xs text-zinc-500">Invited ID: {flag.invitedUserId}</p>}
                <p className="text-xs text-zinc-600 mt-1">{fmtDateTime(flag.createdAt)}</p>
              </div>

              {flag.status === 'OPEN' && (
                <div className="flex flex-col gap-1.5 flex-shrink-0">
                  <button
                    disabled={reviewing === flag.id}
                    onClick={() => handleReview(flag.id, 'DISMISSED')}
                    className="px-2.5 py-1 text-xs rounded-lg bg-zinc-700 text-zinc-300 hover:bg-zinc-600 disabled:opacity-50 transition-colors"
                  >
                    Dismiss
                  </button>
                  <button
                    disabled={reviewing === flag.id}
                    onClick={() => handleReview(flag.id, 'CONFIRMED')}
                    className="px-2.5 py-1 text-xs rounded-lg bg-red-500/20 text-red-400 hover:bg-red-500/30 disabled:opacity-50 transition-colors"
                  >
                    Confirm
                  </button>
                  <button
                    disabled={reviewing === flag.id}
                    onClick={() => handleReview(flag.id, 'REVIEWED')}
                    className="px-2.5 py-1 text-xs rounded-lg bg-blue-500/20 text-blue-400 hover:bg-blue-500/30 disabled:opacity-50 transition-colors"
                  >
                    Review
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}

        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-zinc-500">Page {page} of {totalPages}</span>
            <div className="flex gap-2">
              <button disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="px-3 py-1.5 text-xs rounded-lg bg-zinc-800 text-zinc-300 disabled:opacity-40">Prev</button>
              <button disabled={page >= totalPages} onClick={() => setPage(p => p + 1)} className="px-3 py-1.5 text-xs rounded-lg bg-zinc-800 text-zinc-300 disabled:opacity-40">Next</button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
