import { cn } from '@/lib/utils'
import { formatPrice, formatPriceFull } from '@/lib/utils'

interface PriceDisplayProps {
  amountUzs: number
  size?: 'sm' | 'md' | 'lg' | 'xl'
  full?: boolean
  className?: string
}

const SIZE_CLASSES = {
  sm: 'text-sm font-semibold',
  md: 'text-base font-semibold',
  lg: 'text-xl font-bold',
  xl: 'text-3xl font-bold',
}

export function PriceDisplay({ amountUzs, size = 'md', full = false, className }: PriceDisplayProps) {
  const text = full ? formatPriceFull(amountUzs) : formatPrice(amountUzs)
  return (
    <span className={cn(SIZE_CLASSES[size], 'text-white tabular-nums', className)}>
      {text}
    </span>
  )
}
