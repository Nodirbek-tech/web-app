import { Star, Crown } from 'lucide-react'
import { PriceDisplay } from '@/components/shared/PriceDisplay'
import type { Product } from '@/types'

interface CheckoutSummaryProps {
  product: Product
}

export function CheckoutSummary({ product }: CheckoutSummaryProps) {
  const isStars = product.type === 'TELEGRAM_STARS'

  return (
    <div className="rounded-2xl bg-zinc-900 border border-zinc-800 overflow-hidden">
      {/* Product header */}
      <div className={`p-4 ${isStars ? 'bg-stars-gradient' : 'bg-premium-gradient'}`}>
        <div className="flex items-center gap-3">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
              isStars ? 'bg-yellow-500/20' : 'bg-violet-500/20'
            }`}
          >
            {isStars ? (
              <Star size={24} className="text-stars fill-stars" />
            ) : (
              <Crown size={24} className="text-premium fill-premium" />
            )}
          </div>
          <div>
            <h3 className="text-[15px] font-semibold text-white">{product.name}</h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              {isStars && product.starsAmount
                ? `${product.starsAmount.toLocaleString()} Stars`
                : product.premiumMonths
                ? `${product.premiumMonths} month${product.premiumMonths > 1 ? 's' : ''} Premium`
                : ''}
            </p>
          </div>
        </div>
      </div>

      {/* Price breakdown */}
      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between text-sm">
          <span className="text-zinc-500">Unit price</span>
          <PriceDisplay amountUzs={product.priceUzs} size="sm" />
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-zinc-500">Quantity</span>
          <span className="text-white font-medium">× 1</span>
        </div>
        <div className="h-px bg-zinc-800" />
        <div className="flex items-center justify-between">
          <span className="text-[14px] font-semibold text-white">Total</span>
          <PriceDisplay amountUzs={product.priceUzs} size="lg" />
        </div>
      </div>
    </div>
  )
}
