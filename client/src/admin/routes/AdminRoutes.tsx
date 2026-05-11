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
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="dashboard" replace />} />
    </Routes>
  )
}
