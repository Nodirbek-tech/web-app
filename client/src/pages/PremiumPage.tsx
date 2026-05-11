import { useEffect } from 'react'
import { Crown } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { ProductGrid } from '@/components/product/ProductGrid'
import { ErrorState } from '@/components/shared/ErrorState'
import { useProductsStore } from '@/stores/products.store'

const PREMIUM_FEATURES = [
  'No ads',
  'Animated emoji & stickers',
  '4GB file uploads',
  'Voice-to-text messages',
  'Faster downloads',
]

export function PremiumPage() {
  const { products, loading, error, fetchProducts } = useProductsStore()

  useEffect(() => {
    if (products.length === 0) fetchProducts()
  }, [])

  const premiumProducts = products.filter((p) => p.type === 'TELEGRAM_PREMIUM')

  return (
    <div className="flex flex-col pb-nav">
      <PageHeader
        title="Telegram Premium"
        showBack
        right={<Crown size={20} className="text-premium fill-premium" />}
      />

      {/* Feature list */}
      <div className="mx-4 mb-4 p-4 rounded-2xl bg-premium-gradient border border-violet-500/20">
        <p className="text-xs font-semibold text-premium mb-2">INCLUDED FEATURES</p>
        <div className="space-y-1.5">
          {PREMIUM_FEATURES.map((f) => (
            <div key={f} className="flex items-center gap-2 text-sm text-zinc-300">
              <Crown size={12} className="text-premium flex-shrink-0" />
              {f}
            </div>
          ))}
        </div>
      </div>

      <div className="px-4">
        {error ? (
          <ErrorState message={error} onRetry={fetchProducts} />
        ) : (
          <ProductGrid products={premiumProducts} loading={loading} />
        )}
      </div>
    </div>
  )
}
