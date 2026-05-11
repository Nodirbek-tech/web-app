import { ProductCard } from './ProductCard'
import { SkeletonList } from '@/components/shared/LoadingScreen'
import { EmptyState } from '@/components/shared/EmptyState'
import { ShoppingBag } from 'lucide-react'
import type { Product } from '@/types'

interface ProductGridProps {
  products: Product[]
  loading?: boolean
}

export function ProductGrid({ products, loading }: ProductGridProps) {
  if (loading) return <SkeletonList count={4} />

  if (products.length === 0) {
    return (
      <EmptyState
        icon={<ShoppingBag size={28} />}
        title="No products available"
        description="Check back soon for new offers"
      />
    )
  }

  return (
    <div className="space-y-3">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  )
}
