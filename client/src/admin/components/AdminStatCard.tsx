import { cn } from '@/lib/utils'
import { Skeleton } from '@/components/ui/skeleton'

interface AdminStatCardProps {
  title: string
  value: string | number
  subtitle?: string
  icon?: React.ReactNode
  trend?: { value: number; label?: string }
  color?: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'purple'
  loading?: boolean
  className?: string
}

const colorMap = {
  default: 'bg-zinc-800/60 text-zinc-300',
  success: 'bg-emerald-500/15 text-emerald-400',
  warning: 'bg-amber-500/15 text-amber-400',
  danger: 'bg-red-500/15 text-red-400',
  info: 'bg-sky-500/15 text-sky-400',
  purple: 'bg-violet-500/15 text-violet-400',
}

export function AdminStatCard({
  title,
  value,
  subtitle,
  icon,
  color = 'default',
  loading = false,
  className,
}: AdminStatCardProps) {
  if (loading) {
    return (
      <div className={cn('rounded-xl border border-zinc-800 bg-zinc-900 p-5', className)}>
        <Skeleton className="h-4 w-24 mb-3" />
        <Skeleton className="h-8 w-16" />
      </div>
    )
  }

  return (
    <div className={cn('rounded-xl border border-zinc-800 bg-zinc-900 p-5', className)}>
      <div className="flex items-start justify-between mb-3">
        <p className="text-sm text-zinc-500 font-medium">{title}</p>
        {icon && (
          <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center', colorMap[color])}>
            {icon}
          </div>
        )}
      </div>
      <p className="text-2xl font-bold text-white tabular-nums">{value}</p>
      {subtitle && <p className="text-xs text-zinc-600 mt-1">{subtitle}</p>}
    </div>
  )
}
