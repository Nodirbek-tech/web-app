import { NavLink, useNavigate } from 'react-router-dom'
import { X, LayoutDashboard, ShoppingCart, CreditCard, Package, Star, Shield, AlertTriangle, LogOut, Zap, Gift, Users, Trophy, Settings, Activity, Truck, Route, CheckCircle2, Database, Boxes } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAdminAuthStore } from '../stores/admin-auth.store'
import { toast } from 'sonner'

const NAV_ITEMS = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/orders', label: 'Orders', icon: ShoppingCart },
  { to: '/admin/payments', label: 'Payments', icon: CreditCard },
  { to: '/admin/fulfillments', label: 'Fulfillments', icon: Package },
  { to: '/admin/telegram/balance', label: 'Telegram Balance', icon: Star },
  { to: '/admin/providers', label: 'Providers', icon: Shield },
  { to: '/admin/failed-orders', label: 'Failed Orders', icon: AlertTriangle },
  { to: '/admin/referrals', label: 'Referrals', icon: Gift },
  { to: '/admin/referrals/relationships', label: 'Relationships', icon: Users },
  { to: '/admin/referrals/rewards', label: 'Ref Rewards', icon: Star },
  { to: '/admin/referrals/fraud', label: 'Fraud Flags', icon: AlertTriangle },
  { to: '/admin/referrals/leaderboard', label: 'Leaderboard', icon: Trophy },
  { to: '/admin/referrals/rules', label: 'Ref Rules', icon: Settings },
  { to: '/admin/delivery', label: 'Delivery Ops', icon: Truck },
  { to: '/admin/delivery/providers', label: 'Del. Providers', icon: Users },
  { to: '/admin/delivery/routing', label: 'Del. Routing', icon: Route },
  { to: '/admin/delivery/confirmations', label: 'Del. Confirmations', icon: CheckCircle2 },
  { to: '/admin/delivery/safety', label: 'Del. Safety', icon: Shield },
  { to: '/admin/delivery/health', label: 'Delivery Health', icon: Activity },
  { to: '/admin/queues/health', label: 'Queue Health', icon: Database },
  { to: '/admin/queues/jobs', label: 'Queue Jobs', icon: Activity },
  { to: '/admin/queues/dlq', label: 'Dead Letter Queue', icon: AlertTriangle },
  { to: '/admin/inventory', label: 'Inventory', icon: Boxes },
]

interface AdminMobileNavProps {
  open: boolean
  onClose: () => void
}

export function AdminMobileNav({ open, onClose }: AdminMobileNavProps) {
  const navigate = useNavigate()
  const { adminUser, logout } = useAdminAuthStore()

  const handleLogout = () => {
    logout()
    toast.success('Logged out')
    navigate('/admin/login')
    onClose()
  }

  if (!open) return null

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
        onClick={onClose}
      />
      <aside className="fixed inset-y-0 left-0 z-50 w-64 bg-zinc-900 border-r border-zinc-800 flex flex-col lg:hidden">
        <div className="flex items-center justify-between h-14 px-4 border-b border-zinc-800">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-primary flex items-center justify-center">
              <Zap size={15} className="text-white" strokeWidth={2.5} />
            </div>
            <p className="text-sm font-bold text-white">StarPay Admin</p>
          </div>
          <button onClick={onClose} className="text-zinc-400 hover:text-white">
            <X size={18} />
          </button>
        </div>

        <nav className="flex-1 py-3 space-y-0.5 px-2 overflow-y-auto">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={onClose}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm transition-colors',
                  isActive
                    ? 'bg-primary/15 text-primary font-medium'
                    : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200',
                )
              }
            >
              <Icon size={17} className="flex-shrink-0" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-zinc-800 p-3">
          {adminUser && (
            <div className="px-2 py-2 mb-2">
              <p className="text-xs font-medium text-zinc-300">{adminUser.fullName}</p>
              <p className="text-[11px] text-zinc-600">{adminUser.email}</p>
            </div>
          )}
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm text-zinc-500 hover:text-red-400 hover:bg-red-500/10 transition-colors"
          >
            <LogOut size={17} />
            Logout
          </button>
        </div>
      </aside>
    </>
  )
}
