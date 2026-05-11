import { Users, CheckCircle2, Star, Clock } from 'lucide-react'

interface ReferralStatsCardsProps {
  totalInvites: number
  completedOrders: number
  totalEarnedStars: number
  pendingRewards: number
}

export function ReferralStatsCards({ totalInvites, completedOrders, totalEarnedStars, pendingRewards }: ReferralStatsCardsProps) {
  const cards = [
    { label: 'Invited', value: totalInvites, icon: Users, color: 'text-blue-400', bg: 'bg-blue-500/10' },
    { label: 'Converted', value: completedOrders, icon: CheckCircle2, color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
    { label: 'Stars Earned', value: totalEarnedStars, icon: Star, color: 'text-amber-400', bg: 'bg-amber-500/10' },
    { label: 'Pending', value: pendingRewards, icon: Clock, color: 'text-zinc-400', bg: 'bg-zinc-500/10' },
  ]

  return (
    <div className="grid grid-cols-2 gap-3">
      {cards.map(({ label, value, icon: Icon, color, bg }) => (
        <div key={label} className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4">
          <div className={`w-8 h-8 rounded-xl ${bg} flex items-center justify-center mb-3`}>
            <Icon size={16} className={color} />
          </div>
          <p className="text-xl font-bold text-white">{value.toLocaleString()}</p>
          <p className="text-xs text-zinc-500 mt-0.5">{label}</p>
        </div>
      ))}
    </div>
  )
}
