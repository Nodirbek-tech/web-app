import { Routes, Route, Navigate } from 'react-router-dom'
import { AdminProtectedRoute } from '../components/AdminProtectedRoute'
import { AdminLayout } from '../layouts/AdminLayout'
import { AdminLoginPage } from '../pages/AdminLoginPage'
import { AdminDashboardPage } from '../pages/AdminDashboardPage'
import { AdminOrdersPage } from '../pages/AdminOrdersPage'
import { AdminOrderDetailPage } from '../pages/AdminOrderDetailPage'
import { AdminPaymentsPage } from '../pages/AdminPaymentsPage'
import { AdminPaymentDetailPage } from '../pages/AdminPaymentDetailPage'
import { AdminFulfillmentsPage } from '../pages/AdminFulfillmentsPage'
import { AdminFulfillmentDetailPage } from '../pages/AdminFulfillmentDetailPage'
import { AdminTelegramBalancePage } from '../pages/AdminTelegramBalancePage'
import { AdminProvidersPage } from '../pages/AdminProvidersPage'
import { AdminFailedOrdersPage } from '../pages/AdminFailedOrdersPage'
import { AdminReferralOverviewPage } from '@/features/admin/referrals/pages/AdminReferralOverviewPage'
import { AdminReferralRelationshipsPage } from '@/features/admin/referrals/pages/AdminReferralRelationshipsPage'
import { AdminReferralRewardsPage } from '@/features/admin/referrals/pages/AdminReferralRewardsPage'
import { AdminReferralFraudPage } from '@/features/admin/referrals/pages/AdminReferralFraudPage'
import { AdminReferralLeaderboardPage } from '@/features/admin/referrals/pages/AdminReferralLeaderboardPage'
import { AdminReferralRulesPage } from '@/features/admin/referrals/pages/AdminReferralRulesPage'
import { AdminFulfillmentDiagnosticsPage } from '../pages/AdminFulfillmentDiagnosticsPage'
import { AdminDeliveryHealthPage } from '../pages/AdminDeliveryHealthPage'
import { AdminQueueHealthPage } from '../pages/AdminQueueHealthPage'
import { AdminQueueJobsPage } from '../pages/AdminQueueJobsPage'
import { AdminDLQPage } from '../pages/AdminDLQPage'
import { AdminInventoryPage } from '../pages/AdminInventoryPage'
import { AdminDeliveryOperationsPage } from '../pages/AdminDeliveryOperationsPage'
import { AdminDeliveryProvidersPage } from '../pages/AdminDeliveryProvidersPage'
import { AdminDeliveryRoutingPage } from '../pages/AdminDeliveryRoutingPage'
import { AdminDeliveryConfirmationsPage } from '../pages/AdminDeliveryConfirmationsPage'
import { AdminDeliverySafetyPage } from '../pages/AdminDeliverySafetyPage'

export function AdminRoutes() {
  return (
    <Routes>
      <Route path="login" element={<AdminLoginPage />} />

      <Route element={<AdminProtectedRoute />}>
        <Route element={<AdminLayout />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboardPage />} />
          <Route path="orders" element={<AdminOrdersPage />} />
          <Route path="orders/:id" element={<AdminOrderDetailPage />} />
          <Route path="payments" element={<AdminPaymentsPage />} />
          <Route path="payments/:id" element={<AdminPaymentDetailPage />} />
          <Route path="fulfillments" element={<AdminFulfillmentsPage />} />
          <Route path="fulfillments/:id" element={<AdminFulfillmentDetailPage />} />
          <Route path="telegram/balance" element={<AdminTelegramBalancePage />} />
          <Route path="providers" element={<AdminProvidersPage />} />
          <Route path="failed-orders" element={<AdminFailedOrdersPage />} />
          {/* Referrals */}
          <Route path="referrals" element={<AdminReferralOverviewPage />} />
          <Route path="referrals/relationships" element={<AdminReferralRelationshipsPage />} />
          <Route path="referrals/rewards" element={<AdminReferralRewardsPage />} />
          <Route path="referrals/fraud" element={<AdminReferralFraudPage />} />
          <Route path="referrals/leaderboard" element={<AdminReferralLeaderboardPage />} />
          <Route path="referrals/rules" element={<AdminReferralRulesPage />} />
          {/* Delivery */}
          <Route path="fulfillments/:orderId/diagnostics" element={<AdminFulfillmentDiagnosticsPage />} />
          <Route path="delivery/health" element={<AdminDeliveryHealthPage />} />
          {/* Phase 13A — Queue health */}
          <Route path="queues/health" element={<AdminQueueHealthPage />} />
          {/* Phase 13D — Queue jobs dashboard */}
          <Route path="queues/jobs" element={<AdminQueueJobsPage />} />
          {/* Phase 15 — Dead Letter Queue */}
          <Route path="queues/dlq" element={<AdminDLQPage />} />
          {/* Phase 17A/B — Inventory */}
          <Route path="inventory" element={<AdminInventoryPage />} />
          {/* Phase 23 — Delivery Operations */}
          <Route path="delivery" element={<AdminDeliveryOperationsPage />} />
          <Route path="delivery/providers" element={<AdminDeliveryProvidersPage />} />
          <Route path="delivery/routing" element={<AdminDeliveryRoutingPage />} />
          <Route path="delivery/confirmations" element={<AdminDeliveryConfirmationsPage />} />
          <Route path="delivery/safety" element={<AdminDeliverySafetyPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="dashboard" replace />} />
    </Routes>
  )
}
