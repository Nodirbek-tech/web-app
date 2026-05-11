import { Routes, Route } from 'react-router-dom'
import { AppLayout } from '@/components/layout/AppLayout'
import { HomePage } from '@/pages/HomePage'
import { ProductsPage } from '@/pages/ProductsPage'
import { StarsPage } from '@/pages/StarsPage'
import { PremiumPage } from '@/pages/PremiumPage'
import { CheckoutPage } from '@/pages/CheckoutPage'
import { OrderStatusPage } from '@/pages/OrderStatusPage'
import { HistoryPage } from '@/pages/HistoryPage'
import { ProfilePage } from '@/pages/ProfilePage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { ReferralPage } from '@/features/referrals/pages/ReferralPage'

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/products" element={<ProductsPage />} />
        <Route path="/stars" element={<StarsPage />} />
        <Route path="/premium" element={<PremiumPage />} />
        <Route path="/history" element={<HistoryPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/referrals" element={<ReferralPage />} />
      </Route>
      {/* Full-screen routes (no bottom nav) */}
      <Route path="/checkout/:productId" element={<CheckoutPage />} />
      <Route path="/order/:orderNumber" element={<OrderStatusPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
