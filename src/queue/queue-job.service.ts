import {
  Injectable,
  Inject,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { Queue, Job } from 'bullmq';
import {
  QUEUE_DEMO_TOKEN,
  QUEUE_FULFILLMENT_TOKEN,
  QUEUE_REFERRALS_TOKEN,
  QUEUE_PAYMENTS_TOKEN,
  QUEUE_RECONCILIATION_TOKEN,
  QUEUE_DLQ_TOKEN,
} from './queue.constants';

export type AdminQueueName =
  | 'demo'
  | 'fulfillment'
  | 'referrals'
  | 'payments'
  | 'reconciliation'
  | 'dlq';

export type QueueJobStatus =
  | 'waiting'
  | 'active'
  | 'completed'
  | 'failed'
  | 'delayed'
  | 'paused';

export interface SafeJobSummary {
  queue: AdminQueueName;
  id: string;
  name: string;
  status: QueueJobStatus;
  attemptsMade: number;
  attemptsStarted: number;
  maxAttempts: number;
  progress: number | string | object | null;
  timestamp: string | null;
  processedOn: string | null;
  finishedOn: string | null;
  failedReason: string | null;
  dataPreview: Record<string, unknown>;
}

export interface SafeJobDetail extends SafeJobSummary {
  data: Record<string, unknown>;
  returnvalue: unknown;
  stacktrace: string[];
  opts: Record<string, unknown>;
}

export interface QueueJobCounts {
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
  paused: number;
}

export interface QueueStats {
  demo: QueueJobCounts;
  fulfillment: QueueJobCounts;
  referrals: QueueJobCounts;
  payments: QueueJobCounts;
  reconciliation: QueueJobCounts;
  dlq: QueueJobCounts;
  total: QueueJobCounts;
}

export interface QueueJobsQuery {
  queue?: AdminQueueName | 'all';
  status?: QueueJobStatus | 'all';
  page?: number;
  limit?: number;
}

export interface QueueJobsResult {
  items: SafeJobSummary[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  stats: QueueStats;
}

const SENSITIVE_FIELDS = new Set([
  'token',
  'secret',
  'password',
  'authorization',
  'accessToken',
  'refreshToken',
  'apiKey',
  'signature',
  'merchantSecret',
]);

const ADMIN_QUEUE_NAMES: AdminQueueName[] = [
  'demo',
  'fulfillment',
  'referrals',
  'payments',
  'reconciliation',
  'dlq',
];

const ALL_STATUSES: QueueJobStatus[] = [
  'waiting',
  'active',
  'delayed',
  'failed',
  'completed',
  'paused',
];

@Injectable()
export class QueueJobService {
  private readonly logger = new Logger(QueueJobService.name);

  constructor(
    @Inject(QUEUE_DEMO_TOKEN) private readonly demoQueue: Queue,
    @Inject(QUEUE_FULFILLMENT_TOKEN) private readonly fulfillmentQueue: Queue,
    @Inject(QUEUE_REFERRALS_TOKEN) private readonly referralsQueue: Queue,
    @Inject(QUEUE_PAYMENTS_TOKEN) private readonly paymentsQueue: Queue,
    @Inject(QUEUE_RECONCILIATION_TOKEN) private readonly reconciliationQueue: Queue,
    @Inject(QUEUE_DLQ_TOKEN) private readonly dlqQueue: Queue,
  ) {}

  getQueueByName(queueName: AdminQueueName): Queue {
    switch (queueName) {
      case 'demo':
        return this.demoQueue;
      case 'fulfillment':
        return this.fulfillmentQueue;
      case 'referrals':
        return this.referralsQueue;
      case 'payments':
        return this.paymentsQueue;
      case 'reconciliation':
        return this.reconciliationQueue;
      case 'dlq':
        return this.dlqQueue;
    }
  }

  private maskSensitive(data: unknown): Record<string, unknown> {
    if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
      if (SENSITIVE_FIELDS.has(key)) {
        result[key] = '[REDACTED]';
      } else if (value && typeof value === 'object' && !Array.isArray(value)) {
        result[key] = this.maskSensitive(value);
      } else {
        result[key] = value;
      }
    }
    return result;
  }

  private safePreviewData(data: unknown): Record<string, unknown> {
    const masked = this.maskSensitive(data);
    const preview: Record<string, unknown> = {};
    let count = 0;
    for (const [key, value] of Object.entries(masked)) {
      if (count >= 10) break;
      preview[key] =
        value && typeof value === 'object' && !Array.isArray(value)
          ? '[object]'
          : value;
      count++;
    }
    return preview;
  }

  private toMs(ts: number | undefined | null): string | null {
    if (!ts) return null;
    return new Date(ts).toISOString();
  }

  private async getJobStatus(job: Job): Promise<QueueJobStatus> {
    try {
      const state = await job.getState();
      return state as QueueJobStatus;
    } catch {
      return 'failed';
    }
  }

  serializeJobSummary(
    queueName: AdminQueueName,
    job: Job,
    status: QueueJobStatus,
  ): SafeJobSummary {
    return {
      queue: queueName,
      id: String(job.id ?? ''),
      name: job.name,
      status,
      attemptsMade: job.attemptsMade ?? 0,
      attemptsStarted: (job as any).attemptsStarted ?? 0,
      maxAttempts: (job.opts as any)?.attempts ?? 1,
      progress: (job.progress as number | string | object | null) ?? 0,
      timestamp: this.toMs(job.timestamp),
      processedOn: this.toMs(job.processedOn),
      finishedOn: this.toMs(job.finishedOn),
      failedReason: (job as any).failedReason ?? null,
      dataPreview: this.safePreviewData(job.data),
    };
  }

  serializeJobDetail(
    queueName: AdminQueueName,
    job: Job,
    status: QueueJobStatus,
  ): SafeJobDetail {
    const summary = this.serializeJobSummary(queueName, job, status);
    return {
      ...summary,
      data: this.maskSensitive(job.data),
      returnvalue: job.returnvalue ?? null,
      stacktrace: Array.isArray((job as any).stacktrace)
        ? (job as any).stacktrace
        : [],
      opts: this.maskSensitive(job.opts) as Record<string, unknown>,
    };
  }

  async getQueueStats(): Promise<QueueStats> {
    const zeroCounts = (): QueueJobCounts => ({
      waiting: 0,
      active: 0,
      completed: 0,
      failed: 0,
      delayed: 0,
      paused: 0,
    });

    const stats: QueueStats = {
      demo: zeroCounts(),
      fulfillment: zeroCounts(),
      referrals: zeroCounts(),
      payments: zeroCounts(),
      reconciliation: zeroCounts(),
      dlq: zeroCounts(),
      total: zeroCounts(),
    };

    for (const queueName of ADMIN_QUEUE_NAMES) {
      try {
        const queue = this.getQueueByName(queueName);
        const counts = await queue.getJobCounts(
          'waiting',
          'active',
          'completed',
          'failed',
          'delayed',
          'paused',
        );
        stats[queueName] = {
          waiting: counts.waiting ?? 0,
          active: counts.active ?? 0,
          completed: counts.completed ?? 0,
          failed: counts.failed ?? 0,
          delayed: counts.delayed ?? 0,
          paused: counts.paused ?? 0,
        };
        for (const key of Object.keys(stats.total) as (keyof QueueJobCounts)[]) {
          stats.total[key] += stats[queueName][key];
        }
      } catch (err) {
        this.logger.warn(`Failed to get stats for queue ${queueName}: ${String(err)}`);
      }
    }

    return stats;
  }

  async listJobs(query: QueueJobsQuery): Promise<QueueJobsResult> {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 20));
    const queueFilter = query.queue ?? 'all';
    const statusFilter = query.status ?? 'all';

    const targetQueues: AdminQueueName[] =
      queueFilter === 'all' ? ADMIN_QUEUE_NAMES : [queueFilter as AdminQueueName];
    const targetStatuses: QueueJobStatus[] =
      statusFilter === 'all' ? ALL_STATUSES : [statusFilter as QueueJobStatus];

    const allJobs: SafeJobSummary[] = [];

    for (const queueName of targetQueues) {
      const queue = this.getQueueByName(queueName);
      for (const status of targetStatuses) {
        try {
          const jobs = await queue.getJobs([status], 0, 999);
          for (const job of jobs) {
            allJobs.push(this.serializeJobSummary(queueName, job, status));
          }
        } catch (err) {
          this.logger.warn(
            `Failed to list ${status} jobs for ${queueName}: ${String(err)}`,
          );
        }
      }
    }

    // Sort newest first by timestamp
    allJobs.sort((a, b) => {
      const ta = a.timestamp ? new Date(a.timestamp).getTime() : 0;
      const tb = b.timestamp ? new Date(b.timestamp).getTime() : 0;
      return tb - ta;
    });

    const total = allJobs.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const start = (page - 1) * limit;
    const items = allJobs.slice(start, start + limit);

    const stats = await this.getQueueStats();

    return {
      items,
      pagination: { page, limit, total, totalPages },
      stats,
    };
  }

  async getJob(queueName: AdminQueueName, jobId: string): Promise<SafeJobDetail> {
    const queue = this.getQueueByName(queueName);
    let job: Job | undefined | null;

    try {
      job = await queue.getJob(jobId);
    } catch (err) {
      this.logger.warn(`Error fetching job ${jobId} from ${queueName}: ${String(err)}`);
      throw new NotFoundException(`Job ${jobId} not found in queue ${queueName}`);
    }

    if (!job) {
      this.logger.warn(`Job not found: ${queueName}/${jobId}`);
      throw new NotFoundException(`Job ${jobId} not found in queue ${queueName}`);
    }

    const status = await this.getJobStatus(job);
    return this.serializeJobDetail(queueName, job, status);
  }

  async retryFailedJob(
    queueName: AdminQueueName,
    jobId: string,
  ): Promise<SafeJobSummary> {
    const queue = this.getQueueByName(queueName);
    let job: Job | undefined | null;

    try {
      job = await queue.getJob(jobId);
    } catch (err) {
      this.logger.warn(
        `Error fetching job for retry ${jobId} from ${queueName}: ${String(err)}`,
      );
      throw new NotFoundException(`Job ${jobId} not found in queue ${queueName}`);
    }

    if (!job) {
      this.logger.warn(`Retry denied: job not found ${queueName}/${jobId}`);
      throw new NotFoundException(`Job ${jobId} not found in queue ${queueName}`);
    }

    const status = await this.getJobStatus(job);

    if (status !== 'failed') {
      this.logger.warn(
        `Retry denied: job ${queueName}/${jobId} is ${status}, not failed`,
      );
      throw new BadRequestException(
        `Job ${jobId} is not in failed state (current: ${status})`,
      );
    }

    try {
      await job.retry();
      this.logger.log(`Retried job ${queueName}/${jobId} successfully`);
    } catch (err) {
      this.logger.error(`Retry error for ${queueName}/${jobId}: ${String(err)}`);
      throw new BadRequestException(
        `Failed to retry job: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    const newStatus = await this.getJobStatus(job);
    return this.serializeJobSummary(queueName, job, newStatus);
  }
}
