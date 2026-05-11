import { useEffect, useState, useCallback } from 'react'
import { Trophy, Star } from 'lucide-react'
import { AdminPageHeader } from '@/admin/components/AdminPageHeader'
import { AdminRefreshButton } from '@/admin/components/AdminRefreshButton'
import { fmtUserName } from '@/admin/utils/admin-formatters'
import { adminReferralsApi, AdminLeaderboardEntry } from '../api/admin-referrals.api'

const PERIODS = [
  { value: 'all', label: 'All Time' },
  { value: 'month', label: 'This Month' },
  { value: 'week', label: 'This Week' },
  { value: 'today', label: 'Today' },
]

const MEDAL_COLORS = ['text-amber-400', 'text-zinc-300', 'text-amber-700']

export function AdminReferralLeaderboardPage() {
  const [rows, setRows] = useState<AdminLeaderboardEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [period, setPeriod] = useState('all')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await adminReferralsApi.getLeaderboard(20, period)
      setRows(data)
    } finally {
      setLoading(false)
    }
  }, [period])

  useEffect(() => { load() }, [load])

  return (
    <div className="p-6">
      <AdminPageHeader
        title="Referral Leaderboard"
        description="Top inviters by completed referrals"
        actions={<AdminRefreshButton onClick={load} loading={loading} />}
      />

      <div className="flex gap-2 mb-5">
        {PERIODS.map(({ value, label }) => (
          <button
            key={value}
            onClick={() => setPeriod(value)}
            className={`px-3 py-1.5 text-xs rounded-lg font-medium transition-colors ${
              period === value ? 'bg-primary/20 text-primary border border-primary/30' : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-zinc-800 bg-zinc-900 overflow-hidden">
        {loading ? (
          <div className="text-center py-12 text-zinc-600 text-sm">Loading…</div>
        ) : rows.length === 0 ? (
          <div className="text-center py-12 text-zinc-600 text-sm">No data for this period</div>
        ) : (
          <div className="divide-y divide-zinc-800">
            {rows.map((entry, i) => (
              <div key={entry.id ?? i} className="flex items-center gap-4 px-5 py-4">
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${i < 3 ? 'bg-zinc-800' : ''}`}>
                  {i < 3 ? (
                    <Trophy size={14} className={MEDAL_COLORS[i]} />
                  ) : (
                    <span className="text-xs font-bold text-zinc-500">#{i + 1}</span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-zinc-200">{fmtUserName(entry)}</p>
                  {entry.telegramId && <p className="text-xs text-zinc-500">#{entry.telegramId}</p>}
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-sm font-bold text-white">{entry.completedReferrals} referrals</p>
                  {entry.referralTotalEarnedStars !== undefined && (
                    <p className="text-xs text-amber-400 flex items-center justify-end gap-1">
                      <Star size={11} />
                      {entry.referralTotalEarnedStars} Stars
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
