import { useEffect, useState } from 'react'
import { PageHeader } from '@/components/layout/PageHeader'
import { ProductGrid } from '@/components/product/ProductGrid'
import { ErrorState } from '@/components/shared/ErrorState'
import { useProductsStore } from '@/stores/products.store'
import { haptic } from '@/lib/telegram'
import { cn } from '@/lib/utils'

type Tab = 'all' | 'stars' | 'premium'

export function ProductsPage() {
  const [tab, setTab] = useState<Tab>('all')
  const { products, loading, error, fetchProducts } = useProductsStore()

  useEffect(() => {
    if (products.length === 0) fetchProducts()
  }, [])

  const displayed =
    tab === 'all'
      ? products
      : tab === 'stars'
      ? products.filter((p) => p.type === 'TELEGRAM_STARS')
      : products.filter((p) => p.type === 'TELEGRAM_PREMIUM')

  return (
    <div className="flex flex-col pb-nav">
      <PageHeader title="Shop" />

      {/* Tabs */}
      <div className="px-4 mb-4">
        <div className="flex gap-2 p-1 rounded-xl bg-zinc-900">
          {(['all', 'stars', 'premium'] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => { haptic.select(); setTab(t) }}
              className={cn(
                'flex-1 py-2 rounded-lg text-xs font-semibold transition-all capitalize',
                tab === t ? 'bg-zinc-700 text-white' : 'text-zinc-500',
              )}
            >
              {t === 'all' ? 'All' : t === 'stars' ? '⭐ Stars' : '👑 Premium'}
            </button>
          ))}
        </div>
      </div>

      <div className="px-4">
        {error ? (
          <ErrorState message={error} onRetry={fetchProducts} />
        ) : (
          <ProductGrid products={displayed} loading={loading} />
        )}
      </div>
    </div>
  )
}
