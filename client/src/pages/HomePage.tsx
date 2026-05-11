import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Star, Crown, ChevronRight, ShoppingBag } from 'lucide-react'
import { motion } from 'framer-motion'
import { useAppStore } from '@/stores/app.store'
import { useProductsStore } from '@/stores/products.store'
import { haptic } from '@/lib/telegram'
import { getInitials } from '@/lib/utils'

const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  show: (i: number) => ({ opacity: 1, y: 0, transition: { delay: i * 0.07, duration: 0.3 } }),
}

export function HomePage() {
  const navigate = useNavigate()
  const { user } = useAppStore()
  const { products, fetchProducts, loading } = useProductsStore()

  useEffect(() => {
    if (products.length === 0) fetchProducts()
  }, [])

  const starsProducts = products.filter((p) => p.type === 'TELEGRAM_STARS').slice(0, 2)
  const premiumProducts = products.filter((p) => p.type === 'TELEGRAM_PREMIUM').slice(0, 2)

  const displayName = user
    ? user.first_name + (user.last_name ? ` ${user.last_name}` : '')
    : 'there'
  const initials = user ? getInitials(user.first_name, user.last_name) : '?'

  return (
    <div className="flex flex-col pb-nav animate-fade-in">
      {/* Header */}
      <div className="px-4 pt-5 pb-4">
        <div className="flex items-center justify-between mb-1">
          <div>
            <p className="text-zinc-500 text-sm">Welcome back,</p>
            <h1 className="text-[22px] font-bold text-white leading-tight">
              {displayName} 👋
            </h1>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-primary/20 flex items-center justify-center">
            {user?.photo_url ? (
              <img
                src={user.photo_url}
                alt={displayName}
                className="w-11 h-11 rounded-2xl object-cover"
              />
            ) : (
              <span className="text-primary font-bold text-base">{initials}</span>
            )}
          </div>
        </div>
      </div>

      {/* Hero banner */}
      <motion.div
        custom={0}
        initial="hidden"
        animate="show"
        variants={fadeUp}
        className="mx-4 mb-5"
      >
        <div className="rounded-2xl overflow-hidden bg-gradient-to-br from-[#0f2744] to-[#0a1a2e] border border-primary/20 p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center">
              <Star size={20} className="text-primary" />
            </div>
            <div>
              <p className="text-xs text-zinc-400 leading-none">StarPay</p>
              <p className="text-[15px] font-bold text-white leading-tight">Telegram Shop</p>
            </div>
          </div>
          <p className="text-sm text-zinc-400 leading-relaxed">
            Buy Telegram Stars and Premium subscriptions instantly with Payme or Click.
          </p>
        </div>
      </motion.div>

      {/* Quick actions */}
      <div className="px-4 mb-5">
        <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">Shop by Category</p>
        <div className="grid grid-cols-2 gap-3">
          <motion.button
            custom={1}
            initial="hidden"
            animate="show"
            variants={fadeUp}
            onClick={() => { haptic.medium(); navigate('/stars') }}
            className="flex flex-col items-center gap-2 p-4 rounded-2xl bg-stars-gradient border border-yellow-500/20 active:scale-95 transition-transform"
          >
            <div className="w-10 h-10 rounded-xl bg-yellow-500/20 flex items-center justify-center">
              <Star size={22} className="text-stars fill-stars" />
            </div>
            <span className="text-sm font-semibold text-white">Stars</span>
            <span className="text-xs text-zinc-500">{loading ? '...' : `${starsProducts.length} packages`}</span>
          </motion.button>

          <motion.button
            custom={2}
            initial="hidden"
            animate="show"
            variants={fadeUp}
            onClick={() => { haptic.medium(); navigate('/premium') }}
            className="flex flex-col items-center gap-2 p-4 rounded-2xl bg-premium-gradient border border-violet-500/20 active:scale-95 transition-transform"
          >
            <div className="w-10 h-10 rounded-xl bg-violet-500/20 flex items-center justify-center">
              <Crown size={22} className="text-premium fill-premium" />
            </div>
            <span className="text-sm font-semibold text-white">Premium</span>
            <span className="text-xs text-zinc-500">{loading ? '...' : `${premiumProducts.length} plans`}</span>
          </motion.button>
        </div>
      </div>

      {/* All Products CTA */}
      <motion.div
        custom={3}
        initial="hidden"
        animate="show"
        variants={fadeUp}
        className="mx-4"
      >
        <button
          onClick={() => { haptic.light(); navigate('/products') }}
          className="w-full flex items-center justify-between p-4 rounded-2xl bg-zinc-900 border border-zinc-800 active:scale-[0.98] transition-transform"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-zinc-800 flex items-center justify-center">
              <ShoppingBag size={18} className="text-zinc-300" />
            </div>
            <div className="text-left">
              <p className="text-sm font-semibold text-white">All Products</p>
              <p className="text-xs text-zinc-500">
                {loading ? 'Loading...' : `${products.length} available`}
              </p>
            </div>
          </div>
          <ChevronRight size={18} className="text-zinc-600" />
        </button>
      </motion.div>
    </div>
  )
}
