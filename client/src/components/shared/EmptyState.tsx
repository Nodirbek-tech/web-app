import { cn } from '@/lib/utils'

interface EmptyStateProps {
  icon?: React.ReactNode
  title: string
  description?: string
  action?: React.ReactNode
  className?: string
}

export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-4 px-6 py-12 text-center', className)}>
      {icon && (
        <div className="w-16 h-16 rounded-2xl bg-zinc-800/60 flex items-center justify-center text-zinc-500">
          {icon}
        </div>
      )}
      <div>
        <h3 className="text-[15px] font-semibold text-white mb-1">{title}</h3>
        {description && (
          <p className="text-sm text-zinc-500 leading-relaxed">{description}</p>
        )}
      </div>
      {action && <div>{action}</div>}
    </div>
  )
}
