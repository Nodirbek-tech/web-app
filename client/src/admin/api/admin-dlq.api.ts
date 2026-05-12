import { adminHttpClient } from './admin-http-client'

// ─── Types ────────────────────────────────────────────────────────────────────

export type DlqOriginalQueueName = 'fulfillment' | 'referrals' | 'payments' | 'reconciliation'

export interface DlqJobSummary {
  jobId: string
  originalQueueName: string
  originalJobId: string
  originalJobName: string
  failedReason: string
  attemptsMade: number
  maxAttempts: number
  replayCount: number
  failedAt: string
  capturedAt: string
  poison: boolean
  poisonReason: string | null
  replayedAt: string | null
}

export interface DlqJobDetail extends DlqJobSummary {
  originalJobData: Record<string, unknown>
  stacktrace: string[]
  metadata: Record<string, unknown>
  replayedFromDlqJobId: string | null
  replayedByAdminId: string | null
  replayReason: string | null
  replayAttempt: number
}

export interface DlqJobsResponse {
  items: DlqJobSummary[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export interface GetDlqJobsParams {
  page?: number
  limit?: number
  originalQueueName?: DlqOriginalQueueName | ''
  replayed?: boolean
  poison?: boolean
  search?: string
}

export interface ReplayJobRequest {
  reason?: string
  force?: boolean
  metadata?: Record<string, unknown>
}

export interface ReplayJobResponse {
  success: boolean
  replayJobId: string
  originalQueueName: string
  originalJobId: string
  replayCount: number
  warning?: string
}

// ─── API ─────────────────────────────────────────────────────────────────────

export const adminDlqApi = {
  listDlqJobs: async (params: GetDlqJobsParams = {}): Promise<DlqJobsResponse> => {
    const query: Record<string, string | number | boolean> = {}
    if (params.page) query['page'] = params.page
    if (params.limit) query['limit'] = params.limit
    if (params.originalQueueName) query['originalQueueName'] = params.originalQueueName
    if (params.replayed !== undefined) query['replayed'] = params.replayed
    if (params.poison !== undefined) query['poison'] = params.poison
    if (params.search) query['search'] = params.search

    const res = await adminHttpClient.get<DlqJobsResponse>('/admin/queues/dlq', { params: query })
    return res.data
  },

  getDlqJob: async (jobId: string): Promise<DlqJobDetail> => {
    const res = await adminHttpClient.get<DlqJobDetail>(`/admin/queues/dlq/${encodeURIComponent(jobId)}`)
    return res.data
  },

  replayDlqJob: async (jobId: string, body: ReplayJobRequest = {}): Promise<ReplayJobResponse> => {
    const res = await adminHttpClient.post<ReplayJobResponse>(
      `/admin/queues/dlq/${encodeURIComponent(jobId)}/replay`,
      body,
    )
    return res.data
  },
}
