import { useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { cn } from '@/lib/utils'
import { haptic } from '@/lib/telegram'

interface PageHeaderProps {
  title: string
  subtitle?: string
  showBack?: boolean
  onBack?: () => void
  right?: React.ReactNode
  className?: string
}

export function PageHeader({ title, subtitle, showBack, onBack, right, className }: PageHeaderProps) {
  const navigate = useNavigate()

  const handleBack = () => {
    haptic.light()
    if (onBack) {
      onBack()
    } else {
      navigate(-1)
    }
  }

  return (
    <div className={cn('flex items-center gap-3 px-4 py-4 bg-zinc-950', className)}>
      {showBack && (
        <button
          onClick={handleBack}
          className="flex items-center justify-center w-9 h-9 rounded-xl bg-zinc-800 text-zinc-300 active:scale-95 transition-transform flex-shrink-0"
        >
          <ArrowLeft size={18} strokeWidth={2} />
        </button>
      )}
      <div className="flex-1 min-w-0">
        <h1 className="text-[17px] font-semibold text-white leading-tight truncate">{title}</h1>
        {subtitle && (
          <p className="text-[12px] text-zinc-500 mt-0.5 truncate">{subtitle}</p>
        )}
      </div>
      {right && <div className="flex-shrink-0">{right}</div>}
    </div>
  )
}
