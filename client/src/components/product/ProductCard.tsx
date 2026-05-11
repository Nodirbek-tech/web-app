import { useNavigate } from 'react-router-dom'
import { Star, Crown, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { haptic } from '@/lib/telegram'
import { PriceDisplay } from '@/components/shared/PriceDisplay'
import type { Product } from '@/types'

interface ProductCardProps {
  product: Product
  className?: string
}

export function ProductCard({ product, className }: ProductCardProps) {
  const navigate = useNavigate()
  const isStars = product.type === 'TELEGRAM_STARS'

  const handleTap = () => {
    haptic.medium()
    navigate(`/checkout/${product.id}`)
  }

  return (
    <button
      onClick={handleTap}
      className={cn(
        'w-full text-left rounded-2xl border overflow-hidden card-shine active:scale-[0.98] transition-transform duration-150',
        isStars
          ? 'bg-stars-gradient border-yellow-500/20'
          : 'bg-premium-gradient border-violet-500/20',
        className,
      )}
    >
      <div className="p-4">
        {/* Icon + Badge row */}
        <div className="flex items-start justify-between mb-3">
          <div
            className={cn(
              'w-12 h-12 rounded-2xl flex items-center justify-center',
              isStars ? 'bg-yellow-500/20' : 'bg-violet-500/20',
            )}
          >
            {isStars ? (
              <Star size={24} className="text-stars fill-stars" />
            ) : (
              <Crown size={24} className="text-premium fill-premium" />
            )}
          </div>
          <span
            className={cn(
              'text-[10px] font-bold px-2 py-1 rounded-full',
              isStars ? 'bg-yellow-500/20 text-stars' : 'bg-violet-500/20 text-premium',
            )}
          >
            {isStars ? 'STARS' : 'PREMIUM'}
          </span>
        </div>

        {/* Name + Amount */}
        <div className="mb-3">
          <h3 className="text-[15px] font-semibold text-white leading-tight">{product.name}</h3>
          {product.description && (
            <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed line-clamp-2">
              {product.description}
            </p>
          )}
        </div>

        {/* Amount badge */}
        {isStars && product.starsAmount && (
          <div className="flex items-center gap-1 mb-3">
            <Star size={12} className="text-stars fill-stars" />
            <span className="text-sm font-bold text-stars">{product.starsAmount.toLocaleString()} Stars</span>
          </div>
        )}
        {!isStars && product.premiumMonths && (
          <div className="flex items-center gap-1 mb-3">
            <Crown size={12} className="text-premium" />
            <span className="text-sm font-bold text-premium">
              {product.premiumMonths} {product.premiumMonths === 1 ? 'Month' : 'Months'}
            </span>
          </div>
        )}

        {/* Price + CTA */}
        <div className="flex items-center justify-between">
          <PriceDisplay amountUzs={product.priceUzs} size="md" />
          <div
            className={cn(
              'flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold',
              isStars ? 'bg-yellow-500/20 text-stars' : 'bg-violet-500/20 text-premium',
            )}
          >
            Buy
            <ChevronRight size={13} />
          </div>
        </div>
      </div>
    </button>
  )
}
