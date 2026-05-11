import { useEffect } from 'react'
import { Star } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { ProductGrid } from '@/components/product/ProductGrid'
import { ErrorState } from '@/components/shared/ErrorState'
import { useProductsStore } from '@/stores/products.store'

export function StarsPage() {
  const { products, loading, error, fetchProducts } = useProductsStore()

  useEffect(() => {
    if (products.length === 0) fetchProducts()
  }, [])

  const starsProducts = products.filter((p) => p.type === 'TELEGRAM_STARS')

  return (
    <div className="flex flex-col pb-nav">
      <PageHeader
        title="Telegram Stars"
        showBack
        right={<Star size={20} className="text-stars fill-stars" />}
      />

      {/* Info banner */}
      <div className="mx-4 mb-4 p-4 rounded-2xl bg-stars-gradient border border-yellow-500/20">
        <p className="text-sm text-zinc-300 leading-relaxed">
          ⭐ Send stars to your favorite creators, unlock premium stickers, and boost channels.
        </p>
      </div>

      <div className="px-4">
        {error ? (
          <ErrorState message={error} onRetry={fetchProducts} />
        ) : (
          <ProductGrid products={starsProducts} loading={loading} />
        )}
      </div>
    </div>
  )
}
