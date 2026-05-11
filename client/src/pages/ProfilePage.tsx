import { User, Star, Crown, ShoppingBag, ChevronRight, ExternalLink } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { useAppStore } from '@/stores/app.store'
import { useOrdersStore } from '@/stores/orders.store'
import { getInitials } from '@/lib/utils'
import { haptic } from '@/lib/telegram'
import { useNavigate } from 'react-router-dom'

export function ProfilePage() {
  const { user } = useAppStore()
  const { orders } = useOrdersStore()
  const navigate = useNavigate()

  const displayName = user
    ? user.first_name + (user.last_name ? ` ${user.last_name}` : '')
    : 'Anonymous'

  const initials = user ? getInitials(user.first_name, user.last_name) : '?'

  const starsOrders = orders.filter((o) => o.productType === 'TELEGRAM_STARS' && o.status === 'COMPLETED')
  const premiumOrders = orders.filter((o) => o.productType === 'TELEGRAM_PREMIUM' && o.status === 'COMPLETED')
  const totalOrders = orders.length

  return (
    <div className="flex flex-col pb-nav">
      <PageHeader title="Profile" />

      <div className="px-4 space-y-4">
        {/* User card */}
        <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-5">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-primary/20 flex items-center justify-center flex-shrink-0">
              {user?.photo_url ? (
                <img
                  src={user.photo_url}
                  alt={displayName}
                  className="w-16 h-16 rounded-2xl object-cover"
                />
              ) : (
                <span className="text-primary font-bold text-2xl">{initials}</span>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-[17px] font-bold text-white truncate">{displayName}</h2>
              {user?.username && (
                <p className="text-sm text-zinc-500">@{user.username}</p>
              )}
              {user?.id && (
                <p className="text-xs text-zinc-700 mt-0.5 font-mono">ID: {user.id}</p>
              )}
            </div>
          </div>
        </div>

        {/* Stats */}
        <div>
          <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3 px-1">Stats</p>
          <div className="grid grid-cols-3 gap-3">
            <StatCard
              icon={<ShoppingBag size={18} className="text-primary" />}
              value={totalOrders}
              label="Orders"
              bg="bg-primary/10"
            />
            <StatCard
              icon={<Star size={18} className="text-stars fill-stars" />}
              value={starsOrders.length}
              label="Stars pkgs"
              bg="bg-yellow-500/10"
            />
            <StatCard
              icon={<Crown size={18} className="text-premium fill-premium" />}
              value={premiumOrders.length}
              label="Premium"
              bg="bg-violet-500/10"
            />
          </div>
        </div>

        {/* Menu */}
        <div>
          <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3 px-1">Menu</p>
          <div className="rounded-2xl bg-zinc-900 border border-zinc-800 divide-y divide-zinc-800">
            <MenuRow
              icon={<ShoppingBag size={16} />}
              label="My Orders"
              onTap={() => { haptic.light(); navigate('/history') }}
            />
            <MenuRow
              icon={<Star size={16} />}
              label="Buy Stars"
              onTap={() => { haptic.light(); navigate('/stars') }}
            />
            <MenuRow
              icon={<Crown size={16} />}
              label="Buy Premium"
              onTap={() => { haptic.light(); navigate('/premium') }}
            />
            <MenuRow
              icon={<ExternalLink size={16} />}
              label="Support"
              onTap={() => haptic.light()}
              external
            />
          </div>
        </div>

        {/* Version */}
        <div className="flex items-center justify-center pb-2">
          <p className="text-xs text-zinc-700">StarPay v0.1.0 · Telegram Mini App</p>
        </div>
      </div>
    </div>
  )
}

function StatCard({
  icon,
  value,
  label,
  bg,
}: {
  icon: React.ReactNode
  value: number
  label: string
  bg: string
}) {
  return (
    <div className="flex flex-col items-center gap-2 p-3 rounded-2xl bg-zinc-900 border border-zinc-800">
      <div className={`w-8 h-8 rounded-xl ${bg} flex items-center justify-center`}>{icon}</div>
      <span className="text-lg font-bold text-white">{value}</span>
      <span className="text-[10px] text-zinc-500 text-center leading-tight">{label}</span>
    </div>
  )
}

function MenuRow({
  icon,
  label,
  onTap,
  external,
}: {
  icon: React.ReactNode
  label: string
  onTap: () => void
  external?: boolean
}) {
  return (
    <button
      onClick={onTap}
      className="w-full flex items-center gap-3 px-4 py-3.5 active:bg-zinc-800 transition-colors text-left"
    >
      <span className="text-zinc-400 flex-shrink-0">{icon}</span>
      <span className="flex-1 text-sm font-medium text-zinc-200">{label}</span>
      {external ? (
        <ExternalLink size={14} className="text-zinc-600" />
      ) : (
        <ChevronRight size={14} className="text-zinc-600" />
      )}
    </button>
  )
}
