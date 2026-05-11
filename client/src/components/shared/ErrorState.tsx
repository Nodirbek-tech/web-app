import { AlertCircle, RefreshCw } from 'lucide-react'
import { cn } from '@/lib/utils'
import { haptic } from '@/lib/telegram'

interface ErrorStateProps {
  title?: string
  message: string
  onRetry?: () => void
  className?: string
}

export function ErrorState({ title = 'Something went wrong', message, onRetry, className }: ErrorStateProps) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-4 px-6 py-12 text-center', className)}>
      <div className="w-14 h-14 rounded-2xl bg-red-500/10 flex items-center justify-center">
        <AlertCircle size={28} className="text-error-red" />
      </div>
      <div>
        <h3 className="text-[15px] font-semibold text-white mb-1">{title}</h3>
        <p className="text-sm text-zinc-500 leading-relaxed">{message}</p>
      </div>
      {onRetry && (
        <button
          onClick={() => {
            haptic.medium()
            onRetry()
          }}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-zinc-800 text-sm font-medium text-zinc-200 active:scale-95 transition-transform"
        >
          <RefreshCw size={15} />
          Try again
        </button>
      )}
    </div>
  )
}
