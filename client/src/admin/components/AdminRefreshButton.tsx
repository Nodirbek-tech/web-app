import { RefreshCw } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

interface AdminRefreshButtonProps {
  onClick: () => void
  loading?: boolean
  label?: string
  className?: string
}

export function AdminRefreshButton({
  onClick,
  loading = false,
  label = 'Refresh',
  className,
}: AdminRefreshButtonProps) {
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={onClick}
      disabled={loading}
      className={className}
    >
      <RefreshCw size={14} className={cn(loading && 'animate-spin')} />
      {label}
    </Button>
  )
}
