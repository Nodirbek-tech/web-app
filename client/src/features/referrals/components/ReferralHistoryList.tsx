import { CheckCircle2, Star, UserPlus, AlertTriangle, Clock } from 'lucide-react'
import type { ReferralEvent } from '../api/referrals.api'

const EVENT_CONFIG: Record<string, { icon: React.ComponentType<{ size?: number; className?: string }>; color: string; label: string }> = {
  RELATIONSHIP_CREATED: { icon: UserPlus, color: 'text-blue-400', label: 'New invite' },
  ORDER_COMPLETED: { icon: CheckCircle2, color: 'text-emerald-400', label: 'Order completed' },
  REWARD_ISSUED: { icon: Star, color: 'text-amber-400', label: 'Reward earned' },
  REWARD_PENDING: { icon: Clock, color: 'text-zinc-400', label: 'Reward pending' },
  FRAUD_FLAGGED: { icon: AlertTriangle, color: 'text-red-400', label: 'Flagged' },
  CODE_CREATED: { icon: Star, color: 'text-primary', label: 'Code created' },
}

function fmtTimeAgo(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime()
  const s = Math.floor(ms / 1000)
  if (s < 60) return 'just now'
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  return `${Math.floor(h / 24)}d ago`
}

interface ReferralHistoryListProps {
  events: ReferralEvent[]
}

export function ReferralHistoryList({ events }: ReferralHistoryListProps) {
  if (events.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-sm text-zinc-600">No referral activity yet</p>
        <p className="text-xs text-zinc-700 mt-1">Share your link to get started</p>
      </div>
    )
  }

  return (
    <div className="space-y-0 divide-y divide-zinc-800/50">
      {events.map((event) => {
        const config = EVENT_CONFIG[event.type] ?? { icon: Clock, color: 'text-zinc-500', label: event.type }
        const Icon = config.icon
        const meta = event.metadata as Record<string, unknown> | null
        const stars = meta?.rewardStars as number | undefined

        return (
          <div key={event.id} className="flex items-start gap-3 py-3">
            <div className={`w-7 h-7 rounded-full bg-zinc-800 flex items-center justify-center flex-shrink-0 mt-0.5`}>
              <Icon size={13} className={config.color} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm text-zinc-200">{event.message}</p>
              {stars && (
                <p className="text-xs text-amber-400 font-medium mt-0.5">+{stars} Stars</p>
              )}
            </div>
            <span className="text-[11px] text-zinc-600 flex-shrink-0">{fmtTimeAgo(event.createdAt)}</span>
          </div>
        )
      })}
    </div>
  )
}
