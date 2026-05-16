import { NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  ShoppingCart,
  CreditCard,
  Package,
  Star,
  Shield,
  AlertTriangle,
  LogOut,
  Zap,
  ChevronLeft,
  ChevronRight,
  Gift,
  Users,
  Trophy,
  Settings,
  Activity,
  Database,
  Boxes,
  Truck,
  Route,
  CheckCircle2,
} from 'lucide-react'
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

interface AdminSidebarProps {
  collapsed: boolean
  onToggle: () => void
}

export function AdminSidebar({ collapsed, onToggle }: AdminSidebarProps) {
  const navigate = useNavigate()
  const { adminUser, logout } = useAdminAuthStore()

  const handleLogout = () => {
    logout()
    toast.success('Logged out')
    navigate('/admin/login')
  }

  return (
    <aside
      className={cn(
        'flex flex-col h-full bg-zinc-900 border-r border-zinc-800 transition-all duration-200',
        collapsed ? 'w-[56px]' : 'w-[220px]',
      )}
    >
      {/* Logo */}
      <div className={cn('flex items-center h-14 border-b border-zinc-800 px-3 flex-shrink-0', collapsed ? 'justify-center' : 'gap-2.5')}>
        <div className="w-7 h-7 rounded-lg bg-primary flex items-center justify-center flex-shrink-0">
          <Zap size={15} className="text-white" strokeWidth={2.5} />
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <p className="text-[13px] font-bold text-white leading-none">StarPay</p>
            <p className="text-[10px] text-zinc-500 leading-none mt-0.5">Admin</p>
          </div>
        )}
      </div>

      {/* Nav items */}
      <nav className="flex-1 py-3 space-y-0.5 px-2 overflow-y-auto">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors',
                collapsed ? 'justify-center' : '',
                isActive
                  ? 'bg-primary/15 text-primary font-medium'
                  : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200',
              )
            }
            title={collapsed ? label : undefined}
          >
            <Icon size={17} className="flex-shrink-0" />
            {!collapsed && <span className="truncate">{label}</span>}
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      <div className="border-t border-zinc-800 p-2 space-y-1 flex-shrink-0">
        {!collapsed && adminUser && (
          <div className="px-2.5 py-2 mb-1">
            <p className="text-xs font-medium text-zinc-300 truncate">{adminUser.fullName}</p>
            <p className="text-[11px] text-zinc-600 truncate">{adminUser.email}</p>
          </div>
        )}
        <button
          onClick={handleLogout}
          className={cn(
            'w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-zinc-500 hover:text-red-400 hover:bg-red-500/10 transition-colors',
            collapsed ? 'justify-center' : '',
          )}
          title={collapsed ? 'Logout' : undefined}
        >
          <LogOut size={17} className="flex-shrink-0" />
          {!collapsed && 'Logout'}
        </button>
        <button
          onClick={onToggle}
          className={cn(
            'w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-zinc-600 hover:text-zinc-400 hover:bg-zinc-800 transition-colors',
            collapsed ? 'justify-center' : 'justify-end',
          )}
        >
          {collapsed ? <ChevronRight size={15} /> : (
            <>
              <span className="text-xs">Collapse</span>
              <ChevronLeft size={15} />
            </>
          )}
        </button>
      </div>
    </aside>
  )
}
