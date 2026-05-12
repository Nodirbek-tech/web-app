import { adminHttpClient } from './admin-http-client'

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

export const adminQueuesApi = {
  getHealth: async (): Promise<QueueHealthData> => {
    const res = await adminHttpClient.get<QueueHealthData>('/admin/queues/health')
    return res.data
  },
}
