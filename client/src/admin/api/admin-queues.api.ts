import { adminHttpClient } from './admin-http-client'

// ─── Queue Health ────────────────────────────────────────────────────────────

export interface QueueJobCounts {
  waiting: number
  active: number
  completed: number
  failed: number
  delayed: number
  paused: number
}

export interface QueueStatusEntry {
  name: string
  status: 'healthy' | 'unhealthy'
  counts: QueueJobCounts
}

export interface RedisStatusEntry {
  status: 'healthy' | 'unhealthy'
  host: string
  port: number
}

export interface QueueHealthData {
  redis: RedisStatusEntry
  queues: QueueStatusEntry[]
  timestamp: string
}

// ─── Queue Jobs ──────────────────────────────────────────────────────────────

export type AdminQueueName = 'demo' | 'fulfillment' | 'referrals' | 'payments' | 'reconciliation' | 'dlq'
export type AdminQueueJobStatus =
  | 'waiting'
  | 'active'
  | 'completed'
  | 'failed'
  | 'delayed'
  | 'paused'

export interface AdminQueueJobSummary {
  queue: AdminQueueName
  id: string
  name: string
  status: AdminQueueJobStatus
  attemptsMade: number
  attemptsStarted: number
  maxAttempts: number
  progress: number | object
  timestamp: string | null
  processedOn: string | null
  finishedOn: string | null
  failedReason: string | null
  dataPreview: Record<string, unknown>
}

export interface AdminQueueJobDetail extends AdminQueueJobSummary {
  data: Record<string, unknown>
  returnvalue: unknown
  stacktrace: string[]
  opts: Record<string, unknown>
}

export interface AdminQueueStats {
  demo: QueueJobCounts
  fulfillment: QueueJobCounts
  referrals: QueueJobCounts
  payments: QueueJobCounts
  reconciliation: QueueJobCounts
  dlq: QueueJobCounts
  total: QueueJobCounts
}

export interface QueueJobsResponse {
  items: AdminQueueJobSummary[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
  stats: AdminQueueStats
}

export interface GetAdminQueueJobsParams {
  queue?: AdminQueueName | 'all'
  status?: AdminQueueJobStatus | 'all'
  page?: number
  limit?: number
}

// ─── API ─────────────────────────────────────────────────────────────────────

export const adminQueuesApi = {
  getHealth: async (): Promise<QueueHealthData> => {
    const res = await adminHttpClient.get<QueueHealthData>('/admin/queues/health')
    return res.data
  },

  getJobs: async (params: GetAdminQueueJobsParams = {}): Promise<QueueJobsResponse> => {
    const res = await adminHttpClient.get<QueueJobsResponse>('/admin/queues/jobs', { params })
    return res.data
  },

  getJobDetail: async (queue: AdminQueueName, jobId: string): Promise<AdminQueueJobDetail> => {
    const res = await adminHttpClient.get<AdminQueueJobDetail>(
      `/admin/queues/jobs/${queue}/${jobId}`,
    )
    return res.data
  },

  retryJob: async (queue: AdminQueueName, jobId: string): Promise<AdminQueueJobSummary> => {
    const res = await adminHttpClient.post<AdminQueueJobSummary>(
      `/admin/queues/jobs/${queue}/${jobId}/retry`,
    )
    return res.data
  },
}
