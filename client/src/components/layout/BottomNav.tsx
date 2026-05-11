import { NavLink } from 'react-router-dom'
import { Home, ShoppingBag, ClockIcon, User, Gift } from 'lucide-react'
import { cn } from '@/lib/utils'
import { haptic } from '@/lib/telegram'

const NAV_ITEMS = [
  { to: '/', label: 'Home', icon: Home, exact: true },
  { to: '/products', label: 'Shop', icon: ShoppingBag, exact: false },
  { to: '/history', label: 'Orders', icon: ClockIcon, exact: false },
  { to: '/referrals', label: 'Referrals', icon: Gift, exact: false },
  { to: '/profile', label: 'Profile', icon: User, exact: false },
]

export function BottomNav() {
  return (
    <nav className="flex-shrink-0 bg-zinc-900 border-t border-zinc-800 safe-bottom">
      <div className="flex items-center justify-around h-[56px]">
        {NAV_ITEMS.map(({ to, label, icon: Icon, exact }) => (
          <NavLink
            key={to}
            to={to}
            end={exact}
            onClick={() => haptic.select()}
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center justify-center gap-[3px] flex-1 h-full transition-colors',
                isActive ? 'text-primary' : 'text-zinc-500',
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  size={22}
                  strokeWidth={isActive ? 2.2 : 1.8}
                  className="transition-transform active:scale-90"
                />
                <span className={cn('text-[10px] font-medium leading-none', isActive ? 'text-primary' : 'text-zinc-500')}>
                  {label}
                </span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
