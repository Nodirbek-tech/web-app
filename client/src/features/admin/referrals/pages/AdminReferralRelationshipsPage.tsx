import { useEffect, useState, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { AdminPageHeader } from '@/admin/components/AdminPageHeader'
import { AdminRefreshButton } from '@/admin/components/AdminRefreshButton'
import { AdminStatusBadge } from '@/admin/components/AdminStatusBadge'
import { fmtDateTime, fmtUserName } from '@/admin/utils/admin-formatters'
import { adminReferralsApi, AdminReferralRelationship } from '../api/admin-referrals.api'

const STATUS_COLORS: Record<string, string> = {
  PENDING: 'text-amber-400',
  COMPLETED: 'text-emerald-400',
  REJECTED: 'text-red-400',
}

const FRAUD_COLORS: Record<string, string> = {
  CLEAN: 'text-emerald-400',
  SUSPICIOUS: 'text-amber-400',
  FLAGGED: 'text-red-400',
  CLEARED: 'text-zinc-400',
}

export function AdminReferralRelationshipsPage() {
  const [rows, setRows] = useState<AdminReferralRelationship[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await adminReferralsApi.getRelationships({ page, limit: 20 })
      setRows(res.data)
      setTotal(res.meta.total)
    } finally {
      setLoading(false)
    }
  }, [page])

  useEffect(() => { load() }, [load])

  const totalPages = Math.ceil(total / 20)

  return (
    <div className="p-6">
      <AdminPageHeader
        title="Referral Relationships"
        description={`${total} total relationships`}
        actions={<AdminRefreshButton onClick={load} loading={loading} />}
      />

      <div className="rounded-xl border border-zinc-800 bg-zinc-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-800">
                <th className="px-4 py-3 text-left text-xs font-semibold text-zinc-500 uppercase tracking-wider">Inviter</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-zinc-500 uppercase tracking-wider">Invited</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-zinc-500 uppercase tracking-wider">Code</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-zinc-500 uppercase tracking-wider">Status</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-zinc-500 uppercase tracking-wider">Fraud</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-zinc-500 uppercase tracking-wider">Reward</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-zinc-500 uppercase tracking-wider">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800">
              {loading && rows.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-zinc-600 text-sm">Loading…</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-zinc-600 text-sm">No relationships found</td></tr>
              ) : rows.map((r) => (
                <tr key={r.id} className="hover:bg-zinc-800/40 transition-colors">
                  <td className="px-4 py-3 text-zinc-200">{fmtUserName(r.inviter)}</td>
                  <td className="px-4 py-3 text-zinc-200">{fmtUserName(r.invited)}</td>
                  <td className="px-4 py-3 font-mono text-xs text-zinc-400">{r.referralCode}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-medium ${STATUS_COLORS[r.status] ?? 'text-zinc-400'}`}>{r.status}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-medium ${FRAUD_COLORS[r.fraudStatus] ?? 'text-zinc-400'}`}>{r.fraudStatus}</span>
                  </td>
                  <td className="px-4 py-3">
                    {r.rewardIssued ? (
                      <span className="text-xs text-emerald-400 font-medium">Issued</span>
                    ) : (
                      <span className="text-xs text-zinc-600">Pending</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-zinc-500">{fmtDateTime(r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-zinc-800">
            <span className="text-xs text-zinc-500">Page {page} of {totalPages}</span>
            <div className="flex gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage(p => p - 1)}
                className="px-3 py-1.5 text-xs rounded-lg bg-zinc-800 text-zinc-300 disabled:opacity-40"
              >Prev</button>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage(p => p + 1)}
                className="px-3 py-1.5 text-xs rounded-lg bg-zinc-800 text-zinc-300 disabled:opacity-40"
              >Next</button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
