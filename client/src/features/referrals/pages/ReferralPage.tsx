import { useEffect, useCallback } from 'react'
import { Star, Gift, Users } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { LoadingScreen } from '@/components/shared/LoadingScreen'
import { ErrorState } from '@/components/shared/ErrorState'
import { useReferralStore } from '../store/referral.store'
import { useAppStore } from '@/stores/app.store'
import { InviteShareButton } from '../components/InviteShareButton'
import { ReferralStatsCards } from '../components/ReferralStatsCards'
import { ReferralHistoryList } from '../components/ReferralHistoryList'
import { toast } from 'sonner'
import { RealtimeEvent, RealtimeEventType } from '@/lib/realtime/realtimeTypes'
import { useOrderRealtime } from '@/hooks/useOrderRealtime'

export function ReferralPage() {
  const { user } = useAppStore()
  const { stats, loading, error, fetchStats } = useReferralStore()

  const load = useCallback(async () => {
    if (user) await fetchStats(String(user.id))
  }, [user, fetchStats])

  useEffect(() => { load() }, [load])

  const handleRealtimeEvent = useCallback((event: RealtimeEvent) => {
    if (event.type === RealtimeEventType.REFERRAL_REWARD_ISSUED) {
      const stars = event.payload.rewardStars as number
      toast.success(`You earned ${stars} bonus Stars!`, { description: 'Referral reward received' })
      load()
    } else if (event.type === RealtimeEventType.REFERRAL_INVITE_TRACKED) {
      toast.success('New user joined via your referral link!')
      load()
    } else if (event.type === RealtimeEventType.REFERRAL_STATS_UPDATED) {
      load()
    }
  }, [load])

  // Use existing order realtime hook for user-scoped events (re-using SSE connection)
  useOrderRealtime({ orderNumber: undefined, onEvent: handleRealtimeEvent, pollFn: load })

  if (loading && !stats) return <LoadingScreen message="Loading referrals..." />

  if (error && !stats) {
    return (
      <div className="flex flex-col pb-nav">
        <PageHeader title="Referrals" showBack />
        <div className="px-4">
          <ErrorState message={error} onRetry={load} />
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col pb-nav">
      <PageHeader title="Referrals" showBack />

      <div className="px-4 space-y-5 pb-6">
        {/* Hero */}
        <div className="rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 border border-primary/20 p-5 text-center">
          <div className="w-12 h-12 rounded-2xl bg-primary/20 flex items-center justify-center mx-auto mb-3">
            <Gift size={22} className="text-primary" />
          </div>
          <h2 className="text-base font-bold text-white">Invite Friends, Earn Stars</h2>
          <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
            Share your referral link. When your friend buys Stars or Premium, you earn bonus Stars automatically.
          </p>
        </div>

        {/* Share section */}
        {stats?.referralCode && stats.referralLink ? (
          <InviteShareButton referralLink={stats.referralLink} referralCode={stats.referralCode} />
        ) : (
          <div className="text-center py-4">
            <p className="text-sm text-zinc-500">Loading your referral code…</p>
          </div>
        )}

        {/* Stats */}
        {stats && (
          <ReferralStatsCards
            totalInvites={stats.totalInvites}
            completedOrders={stats.completedOrders}
            totalEarnedStars={stats.totalEarnedStars}
            pendingRewards={stats.pendingRewards}
          />
        )}

        {/* Bonus balance */}
        {stats && stats.bonusStars > 0 && (
          <div className="flex items-center gap-3 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20">
            <Star size={18} className="text-amber-400 flex-shrink-0" />
            <div>
              <p className="text-sm font-semibold text-amber-300">{stats.bonusStars} bonus Stars available</p>
              <p className="text-xs text-zinc-500">Your unclaimed referral rewards</p>
            </div>
          </div>
        )}

        {/* Reward rules explanation */}
        <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Users size={14} className="text-zinc-400" />
            <p className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">How it works</p>
          </div>
          <div className="space-y-2 text-xs text-zinc-500">
            <div className="flex justify-between">
              <span>Friend buys 100+ Stars</span>
              <span className="text-amber-400 font-medium">You get +5 Stars</span>
            </div>
            <div className="flex justify-between">
              <span>Friend buys 500+ Stars</span>
              <span className="text-amber-400 font-medium">You get +25 Stars</span>
            </div>
            <div className="flex justify-between">
              <span>Friend buys 1000+ Stars</span>
              <span className="text-amber-400 font-medium">You get +50 Stars</span>
            </div>
            <div className="flex justify-between">
              <span>Friend buys Premium</span>
              <span className="text-amber-400 font-medium">You get +15 Stars</span>
            </div>
          </div>
          <p className="text-[11px] text-zinc-600">Rewards issued on friend's first completed order.</p>
        </div>

        {/* History */}
        <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4">
          <p className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-3">Recent Activity</p>
          <ReferralHistoryList events={stats?.history ?? []} />
        </div>
      </div>
    </div>
  )
}
