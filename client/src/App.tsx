import { useEffect } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { Toaster } from 'sonner'
import { AppRoutes } from '@/routes/AppRoutes'
import { AdminRoutes } from '@/admin/routes/AdminRoutes'
import { useAppStore } from '@/stores/app.store'
import { LoadingScreen } from '@/components/shared/LoadingScreen'

export function App() {
  const { initApp, isReady } = useAppStore()

  useEffect(() => {
    initApp()
  }, [])

  if (!isReady) {
    return (
      <div className="flex items-center justify-center h-full">
        <LoadingScreen message="Starting..." />
      </div>
    )
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/admin/*" element={<AdminRoutes />} />
        <Route path="/*" element={<AppRoutes />} />
      </Routes>
      <Toaster theme="dark" position="top-right" richColors />
    </BrowserRouter>
  )
}
