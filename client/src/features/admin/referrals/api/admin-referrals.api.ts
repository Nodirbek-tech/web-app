import { adminHttpClient } from '@/admin/api/admin-http-client'
import { normalizePaginatedResponse } from '@/admin/utils/admin-normalizers'
import type { PaginatedResponse } from '@/admin/types/admin.types'

export interface AdminReferralOverview {
  totalReferralUsers: number
  totalInvited: number
  totalCompleted: number
  totalRewardStarsIssued: number
  openFraudFlags: number
  conversionRate: number
}

export interface AdminReferralUser {
  id: string
  telegramId?: string | null
  firstName?: string | null
  lastName?: string | null
  username?: string | null
}

export interface AdminReferralRelationship {
  id: string
  inviterUserId: string
  invitedUserId: string
  referralCode: string
  status: string
  firstOrderId?: string | null
  firstCompletedOrderAt?: string | null
  rewardIssued: boolean
  fraudStatus: string
  fraudReason?: string | null
  createdAt: string
  updatedAt: string
  inviter?: AdminReferralUser
  invited?: AdminReferralUser
}

export interface AdminReferralReward {
  id: string
  inviterUserId: string
  invitedUserId: string
  orderId: string
  relationshipId: string
  rewardStars: number
  status: string
  reason?: string | null
  issuedAt?: string | null
  createdAt: string
  inviter?: AdminReferralUser
}

export interface AdminReferralEvent {
  id: string
  userId?: string | null
  inviterUserId?: string | null
  invitedUserId?: string | null
  orderId?: string | null
  type: string
  message: string
  metadata?: Record<string, unknown> | null
  createdAt: string
}

export interface AdminFraudFlag {
  id: string
  relationshipId?: string | null
  userId?: string | null
  inviterUserId?: string | null
  invitedUserId?: string | null
  severity: string
  reason: string
  status: string
  metadata?: Record<string, unknown> | null
  createdAt: string
  reviewedAt?: string | null
}

export interface AdminReferralRule {
  id: string
  name: string
  productType: string
  minStarsAmount?: number | null
  rewardStars: number
  rewardMode: string
  isActive: boolean
  priority: number
  createdAt: string
  updatedAt: string
}

export interface AdminLeaderboardEntry {
  id?: string
  telegramId?: string | null
  firstName?: string | null
  lastName?: string | null
  username?: string | null
  referralTotalEarnedStars?: number
  completedReferrals: number
}

export interface AdminReferralRelationshipsQuery {
  page?: number
  limit?: number
  inviterTelegramId?: string
  invitedTelegramId?: string
  status?: string
  fraudStatus?: string
  dateFrom?: string
  dateTo?: string
}

export interface AdminReferralRewardsQuery {
  page?: number
  limit?: number
  status?: string
  inviterTelegramId?: string
  orderNumber?: string
  dateFrom?: string
  dateTo?: string
}

export interface AdminReferralEventsQuery {
  page?: number
  limit?: number
  type?: string
  userId?: string
  dateFrom?: string
  dateTo?: string
}

export interface AdminFraudFlagsQuery {
  page?: number
  limit?: number
  severity?: string
  status?: string
}

export const adminReferralsApi = {
  getOverview: async (): Promise<AdminReferralOverview> => {
    const res = await adminHttpClient.get<AdminReferralOverview>('/admin/referrals/overview')
    return res.data
  },

  getRelationships: async (query: AdminReferralRelationshipsQuery = {}): Promise<PaginatedResponse<AdminReferralRelationship>> => {
    const res = await adminHttpClient.get('/admin/referrals/relationships', { params: query })
    return normalizePaginatedResponse<AdminReferralRelationship>(res.data)
  },

  getRewards: async (query: AdminReferralRewardsQuery = {}): Promise<PaginatedResponse<AdminReferralReward>> => {
    const res = await adminHttpClient.get('/admin/referrals/rewards', { params: query })
    return normalizePaginatedResponse<AdminReferralReward>(res.data)
  },

  getEvents: async (query: AdminReferralEventsQuery = {}): Promise<PaginatedResponse<AdminReferralEvent>> => {
    const res = await adminHttpClient.get('/admin/referrals/events', { params: query })
    return normalizePaginatedResponse<AdminReferralEvent>(res.data)
  },

  getFraudFlags: async (query: AdminFraudFlagsQuery = {}): Promise<PaginatedResponse<AdminFraudFlag>> => {
    const res = await adminHttpClient.get('/admin/referrals/fraud-flags', { params: query })
    return normalizePaginatedResponse<AdminFraudFlag>(res.data)
  },

  reviewFraudFlag: async (id: string, status: 'REVIEWED' | 'DISMISSED' | 'CONFIRMED'): Promise<AdminFraudFlag> => {
    const res = await adminHttpClient.patch<AdminFraudFlag>(`/admin/referrals/fraud-flags/${id}/review`, { status })
    return res.data
  },

  getLeaderboard: async (limit = 10, period = 'all'): Promise<AdminLeaderboardEntry[]> => {
    const res = await adminHttpClient.get<AdminLeaderboardEntry[]>('/admin/referrals/leaderboard', { params: { limit, period } })
    return res.data
  },

  getRules: async (): Promise<AdminReferralRule[]> => {
    const res = await adminHttpClient.get<AdminReferralRule[]>('/admin/referrals/rules')
    return res.data
  },

  createRule: async (data: Partial<AdminReferralRule>): Promise<AdminReferralRule> => {
    const res = await adminHttpClient.post<AdminReferralRule>('/admin/referrals/rules', data)
    return res.data
  },

  updateRule: async (id: string, data: Partial<AdminReferralRule>): Promise<AdminReferralRule> => {
    const res = await adminHttpClient.patch<AdminReferralRule>(`/admin/referrals/rules/${id}`, data)
    return res.data
  },

  deleteRule: async (id: string): Promise<void> => {
    await adminHttpClient.delete(`/admin/referrals/rules/${id}`)
  },
}
