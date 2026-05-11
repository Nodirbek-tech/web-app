import { adminHttpClient } from './admin-http-client'
import type { AdminLoginRequest, AdminLoginResponse, AdminUser } from '../types/admin.types'

export const adminAuthApi = {
  login: async (dto: AdminLoginRequest): Promise<AdminLoginResponse> => {
    const res = await adminHttpClient.post<AdminLoginResponse>('/auth/admin/login', dto)
    const data = res.data as unknown as Record<string, unknown>
    // Defensive parsing: support both { accessToken, admin } and { token, user }
    return {
      accessToken: (data.accessToken ?? data.token ?? '') as string,
      admin: (data.admin ?? data.user ?? data) as AdminUser,
    }
  },

  getMe: async (): Promise<AdminUser> => {
    const res = await adminHttpClient.get<AdminUser>('/admin/me')
    return res.data
  },
}
