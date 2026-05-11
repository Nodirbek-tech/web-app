import { create } from 'zustand'
import { adminAuthApi } from '../api/admin-auth.api'
import { ADMIN_ACCESS_TOKEN, setAdminUnauthorizedHandler } from '../api/admin-http-client'
import type { AdminLoginRequest, AdminUser } from '../types/admin.types'

interface AdminAuthStore {
  token: string | null
  adminUser: AdminUser | null
  isAuthenticated: boolean
  isLoading: boolean
  error: string | null
  login: (req: AdminLoginRequest) => Promise<void>
  fetchMe: () => Promise<void>
  logout: () => void
  setToken: (token: string) => void
  clearAuth: () => void
  initAuth: () => void
}

export const useAdminAuthStore = create<AdminAuthStore>((set, get) => {
  // Register 401 handler to clear auth on unauthorized responses
  setAdminUnauthorizedHandler(() => get().clearAuth())

  return {
    token: localStorage.getItem(ADMIN_ACCESS_TOKEN),
    adminUser: null,
    isAuthenticated: !!localStorage.getItem(ADMIN_ACCESS_TOKEN),
    isLoading: false,
    error: null,

    login: async (req) => {
      set({ isLoading: true, error: null })
      try {
        const res = await adminAuthApi.login(req)
        localStorage.setItem(ADMIN_ACCESS_TOKEN, res.accessToken)
        set({
          token: res.accessToken,
          adminUser: res.admin,
          isAuthenticated: true,
          isLoading: false,
          error: null,
        })
      } catch (e: unknown) {
        set({
          isLoading: false,
          error: e instanceof Error ? e.message : 'Login failed',
          isAuthenticated: false,
        })
        throw e
      }
    },

    fetchMe: async () => {
      try {
        const admin = await adminAuthApi.getMe()
        set({ adminUser: admin })
      } catch {
        // If /admin/me fails, token may be invalid
        get().clearAuth()
      }
    },

    logout: () => {
      get().clearAuth()
    },

    setToken: (token) => {
      localStorage.setItem(ADMIN_ACCESS_TOKEN, token)
      set({ token, isAuthenticated: true })
    },

    clearAuth: () => {
      localStorage.removeItem(ADMIN_ACCESS_TOKEN)
      set({ token: null, adminUser: null, isAuthenticated: false, error: null })
    },

    initAuth: () => {
      const token = localStorage.getItem(ADMIN_ACCESS_TOKEN)
      if (token) {
        set({ token, isAuthenticated: true })
        get().fetchMe()
      }
    },
  }
})
