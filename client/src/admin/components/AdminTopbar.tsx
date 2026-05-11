import { Menu, Bell } from 'lucide-react'
import { useAdminAuthStore } from '../stores/admin-auth.store'
import { getInitials } from '@/lib/utils'

interface AdminTopbarProps {
  onMobileMenuOpen?: () => void
}

export function AdminTopbar({ onMobileMenuOpen }: AdminTopbarProps) {
  const { adminUser } = useAdminAuthStore()
  const initials = adminUser ? getInitials(adminUser.fullName) : 'A'

  return (
    <header className="h-14 flex items-center justify-between px-4 border-b border-zinc-800 bg-zinc-950 flex-shrink-0">
      <div className="flex items-center gap-3">
        <button
          onClick={onMobileMenuOpen}
          className="lg:hidden w-8 h-8 rounded-lg flex items-center justify-center text-zinc-400 hover:bg-zinc-800 hover:text-white transition-colors"
        >
          <Menu size={18} />
        </button>
      </div>

      <div className="flex items-center gap-2">
        <button className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-500 hover:bg-zinc-800 hover:text-zinc-300 transition-colors">
          <Bell size={16} />
        </button>
        <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center">
          <span className="text-xs font-semibold text-primary">{initials}</span>
        </div>
      </div>
    </header>
  )
}
