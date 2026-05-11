import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { CheckoutSummary } from '@/components/checkout/CheckoutSummary'
import { PaymentProviderSelector } from '@/components/checkout/PaymentProviderSelector'
import { ErrorState } from '@/components/shared/ErrorState'
import { LoadingScreen } from '@/components/shared/LoadingScreen'
import { useCheckoutStore } from '@/stores/checkout.store'
import { useProductsStore } from '@/stores/products.store'
import { useAppStore } from '@/stores/app.store'
import { productsApi } from '@/api/products.api'
import { haptic, tg } from '@/lib/telegram'
import type { PaymentProvider, Product } from '@/types'

export function CheckoutPage() {
  const { productId } = useParams<{ productId: string }>()
  const navigate = useNavigate()
  const { user } = useAppStore()
  const { getById } = useProductsStore()
  const { provider, setProduct, setProvider, checkout, loading, error } = useCheckoutStore()

  const [product, setLocalProduct] = useState<Product | null>(null)
  const [fetchingProduct, setFetchingProduct] = useState(false)
  const [productError, setProductError] = useState<string | null>(null)

  useEffect(() => {
    if (!productId) return
    const cached = getById(productId)
    if (cached) {
      setLocalProduct(cached)
      setProduct(cached)
    } else {
      setFetchingProduct(true)
      productsApi
        .getById(productId)
        .then((p) => {
          setLocalProduct(p)
          setProduct(p)
        })
        .catch((e: Error) => setProductError(e.message))
        .finally(() => setFetchingProduct(false))
    }
  }, [productId])

  const handlePay = async () => {
    if (!user || !product) return
    haptic.medium()
    try {
      const { orderNumber, paymentUrl } = await checkout({
        telegramId: user.id,
        firstName: user.first_name,
        lastName: user.last_name,
        username: user.username,
      })

      if (paymentUrl && provider !== 'MOCK') {
        tg.openLink(paymentUrl)
      }
      navigate(`/order/${orderNumber}`, { replace: true })
    } catch {
      haptic.error()
    }
  }

  if (fetchingProduct) return <LoadingScreen message="Loading product..." />

  if (productError || !product) {
    return (
      <div className="flex flex-col pb-nav">
        <PageHeader title="Checkout" showBack />
        <div className="px-4">
          <ErrorState
            message={productError ?? 'Product not found'}
            onRetry={() => navigate('/products')}
          />
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col pb-nav">
      <PageHeader title="Checkout" showBack />

      <div className="px-4 space-y-4">
        {/* Product summary */}
        <CheckoutSummary product={product} />

        {/* Provider selector */}
        <PaymentProviderSelector
          value={provider}
          onChange={(p: PaymentProvider) => setProvider(p)}
        />

        {/* Error */}
        {error && (
          <div className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20">
            <p className="text-sm text-error-red">{error}</p>
          </div>
        )}

        {/* Pay button */}
        <button
          onClick={handlePay}
          disabled={loading || !user}
          className="w-full flex items-center justify-center gap-2 py-4 rounded-2xl bg-primary-gradient text-white font-semibold text-base disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98] transition-transform"
        >
          {loading ? (
            <>
              <Loader2 size={18} className="animate-spin" />
              Creating order...
            </>
          ) : (
            `Pay via ${provider === 'MOCK' ? 'Test' : provider.charAt(0) + provider.slice(1).toLowerCase()}`
          )}
        </button>

        <p className="text-xs text-zinc-600 text-center leading-relaxed">
          {provider === 'MOCK'
            ? 'Test payment — processes instantly with no redirect.'
            : 'You will be redirected to the payment provider. Return here after completing the payment.'}
        </p>
      </div>
    </div>
  )
}
