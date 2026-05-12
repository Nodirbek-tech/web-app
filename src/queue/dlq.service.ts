import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { Job, Queue } from 'bullmq';
import {
  DLQ_JOB_NAMES,
  QUEUE_DLQ_TOKEN,
  QUEUE_FULFILLMENT_TOKEN,
  QUEUE_PAYMENTS_TOKEN,
  QUEUE_RECONCILIATION_TOKEN,
  QUEUE_REFERRALS_TOKEN,
  type DlqJobPayload,
  type DlqOriginalQueueName,
} from './queue.constants';
import type { ReplayJobDto } from './dto/replay-job.dto';

// ─── Input / Output interfaces ────────────────────────────────────────────────

export interface CaptureFailedJobInput {
  originalQueueName: DlqOriginalQueueName;
  originalJobId: string;
  originalJobName: string;
  originalJobData: Record<string, unknown>;
  failedReason: string;
  stacktrace: string[];
  attemptsMade: number;
  maxAttempts: number;
  failedAt: string;
}

export interface DlqJobSummary {
  jobId: string;
  originalQueueName: string;
  originalJobId: string;
  originalJobName: string;
  failedReason: string;
  attemptsMade: number;
  maxAttempts: number;
  replayCount: number;
  failedAt: string;
  capturedAt: string;
  poison: boolean;
  poisonReason: string | null;
  replayedAt: string | null;
}

export interface DlqJobDetail extends DlqJobSummary {
  originalJobData: Record<string, unknown>;
  stacktrace: string[];
  metadata: Record<string, unknown>;
  replayedFromDlqJobId: string | null;
  replayedByAdminId: string | null;
  replayReason: string | null;
  replayAttempt: number;
}

export interface ListDlqJobsQuery {
  page?: number;
  limit?: number;
  originalQueueName?: string;
  replayed?: boolean;
  poison?: boolean;
  search?: string;
}

export interface ListDlqJobsResult {
  items: DlqJobSummary[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ReplayResult {
  success: boolean;
  replayJobId: string;
  originalQueueName: string;
  originalJobId: string;
  replayCount: number;
  warning?: string;
}

export interface PoisonCheckResult {
  isPoison: boolean;
  reason: string | null;
  warning?: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const SUPPORTED_REPLAY_QUEUES = new Set<DlqOriginalQueueName>([
  'fulfillment',
  'referrals',
  'payments',
  'reconciliation',
]);

const POISON_REPLAY_THRESHOLD = 3;

const POISON_ERROR_KEYWORDS = [
  'ValidationError',
  'validation failed',
  'invalid input',
  'schema validation',
  'BadRequestException',
  'ForbiddenException',
  'ZodError',
  'PrismaClientKnownRequestError',
];

const REPLAY_DEBOUNCE_MS = 10_000;

const ALL_JOB_STATES = [
  'waiting',
  'active',
  'completed',
  'failed',
  'delayed',
  'paused',
] as const;

// ─── Service ──────────────────────────────────────────────────────────────────

@Injectable()
export class DlqService {
  private readonly logger = new Logger(DlqService.name);

  constructor(
    @Inject(QUEUE_DLQ_TOKEN) private readonly dlqQueue: Queue,
    @Inject(QUEUE_FULFILLMENT_TOKEN) private readonly fulfillmentQueue: Queue,
    @Inject(QUEUE_REFERRALS_TOKEN) private readonly referralQueue: Queue,
    @Inject(QUEUE_PAYMENTS_TOKEN) private readonly paymentsQueue: Queue,
    @Inject(QUEUE_RECONCILIATION_TOKEN) private readonly reconciliationQueue: Queue,
  ) {}

  // ─── Capture ────────────────────────────────────────────────────────────────

  async captureFailedJob(input: CaptureFailedJobInput): Promise<void> {
    const dlqJobId = `dlq:${input.originalQueueName}:${input.originalJobId}`;

    try {
      // Idempotency: skip if already captured
      const existing = await this.dlqQueue.getJob(dlqJobId);
      if (existing) {
        this.logger.warn(
          `[DLQ] Duplicate capture skipped: ${dlqJobId} — already in DLQ`,
        );
        return;
      }

      const now = new Date().toISOString();
      const payload: DlqJobPayload = {
        originalQueueName: input.originalQueueName,
        originalJobId: input.originalJobId,
        originalJobName: input.originalJobName,
        originalJobData: input.originalJobData,
        failedReason: input.failedReason,
        stacktrace: input.stacktrace,
        attemptsMade: input.attemptsMade,
        maxAttempts: input.maxAttempts,
        failedAt: input.failedAt,
        capturedAt: now,
        replayCount: 0,
        poison: false,
        poisonReason: null,
        metadata: {},
        replayedFromDlqJobId: null,
        replayedAt: null,
        replayedByAdminId: null,
        replayReason: null,
        replayAttempt: 0,
      };

      await this.dlqQueue.add(DLQ_JOB_NAMES.FAILED_JOB_CAPTURED, payload, {
        jobId: dlqJobId,
        attempts: 2,
        backoff: { type: 'fixed', delay: 5_000 },
        removeOnComplete: { count: 50_000 },
        removeOnFail: { count: 10_000 },
      });

      this.logger.warn(
        `[DLQ] Captured final failure: queue=${input.originalQueueName} originalJobId=${input.originalJobId} dlqJobId=${dlqJobId} reason="${input.failedReason}"`,
      );
    } catch (err) {
      // DLQ capture must never crash the original worker
      this.logger.error(
        `[DLQ] Failed to capture job ${dlqJobId}: ${(err as Error).message}`,
      );
    }
  }

  // ─── List ────────────────────────────────────────────────────────────────────

  async listDlqJobs(query: ListDlqJobsQuery): Promise<ListDlqJobsResult> {
    const allJobs: Job[] = [];

    for (const state of ALL_JOB_STATES) {
      try {
        const jobs = await this.dlqQueue.getJobs([state], 0, 999);
        allJobs.push(...jobs);
      } catch (err) {
        this.logger.debug(`[DLQ] Could not fetch ${state} jobs: ${(err as Error).message}`);
      }
    }

    let summaries = allJobs.map((job) => this.serializeSummary(job));

    if (query.originalQueueName) {
      summaries = summaries.filter(
        (s) => s.originalQueueName === query.originalQueueName,
      );
    }
    if (query.replayed !== undefined) {
      summaries = summaries.filter((s) =>
        query.replayed ? s.replayCount > 0 : s.replayCount === 0,
      );
    }
    if (query.poison !== undefined) {
      summaries = summaries.filter((s) => s.poison === query.poison);
    }
    if (query.search) {
      const search = query.search.toLowerCase();
      summaries = summaries.filter(
        (s) =>
          s.originalJobId.toLowerCase().includes(search) ||
          s.failedReason.toLowerCase().includes(search) ||
          s.originalJobName.toLowerCase().includes(search),
      );
    }

    summaries.sort((a, b) => {
      const ta = a.capturedAt ? new Date(a.capturedAt).getTime() : 0;
      const tb = b.capturedAt ? new Date(b.capturedAt).getTime() : 0;
      return tb - ta;
    });

    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 20));
    const total = summaries.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const start = (page - 1) * limit;

    return {
      items: summaries.slice(start, start + limit),
      pagination: { page, limit, total, totalPages },
    };
  }

  // ─── Detail ──────────────────────────────────────────────────────────────────

  async getDlqJob(dlqJobId: string): Promise<DlqJobDetail> {
    let job: Job | undefined | null;
    try {
      job = await this.dlqQueue.getJob(dlqJobId);
    } catch (err) {
      this.logger.warn(`[DLQ] Error fetching job ${dlqJobId}: ${(err as Error).message}`);
      throw new NotFoundException(`DLQ job not found: ${dlqJobId}`);
    }

    if (!job) {
      throw new NotFoundException(`DLQ job not found: ${dlqJobId}`);
    }

    return this.serializeDetail(job);
  }

  // ─── Replay ──────────────────────────────────────────────────────────────────

  async replayDlqJob(
    dlqJobId: string,
    dto: ReplayJobDto,
    adminId?: string,
  ): Promise<ReplayResult> {
    let job: Job | undefined | null;
    try {
      job = await this.dlqQueue.getJob(dlqJobId);
    } catch (err) {
      throw new NotFoundException(`DLQ job not found: ${dlqJobId}`);
    }

    if (!job) {
      throw new NotFoundException(`DLQ job not found: ${dlqJobId}`);
    }

    const payload = job.data as DlqJobPayload;

    // Validate supported queue
    if (!SUPPORTED_REPLAY_QUEUES.has(payload.originalQueueName)) {
      throw new BadRequestException(
        `Replay not supported for queue "${payload.originalQueueName}"`,
      );
    }

    // Poison check — warn but allow unless force=false and clearly unsafe
    const poisonCheck = this.detectPoisonJob(payload);
    let warning: string | undefined;

    if (poisonCheck.isPoison && !dto.force) {
      warning = `Poison warning: ${poisonCheck.reason}. Use force=true to override.`;
      this.logger.warn(`[DLQ] Poison replay attempted: ${dlqJobId} — ${poisonCheck.reason}`);
    }

    // Debounce duplicate replay (10s window, unless force=true)
    if (payload.replayedAt && !dto.force) {
      const replayedMs = new Date(payload.replayedAt).getTime();
      if (Date.now() - replayedMs < REPLAY_DEBOUNCE_MS) {
        throw new BadRequestException(
          'Replay was just requested. Wait a moment or use force=true to override.',
        );
      }
    }

    const now = new Date().toISOString();
    const newReplayCount = payload.replayCount + 1;
    const replayJobId = `replay:${payload.originalQueueName}:${payload.originalJobId}:${Date.now()}`;

    // Build replay job data — preserve original payload, append replay metadata
    const replayData: Record<string, unknown> = {
      ...payload.originalJobData,
      _dlqReplayMeta: {
        replayedFromDlqJobId: dlqJobId,
        originalJobId: payload.originalJobId,
        replayAttempt: newReplayCount,
        replayedAt: now,
        replayedByAdminId: adminId ?? null,
        replayReason: dto.reason ?? null,
      },
    };

    const targetQueue = this.getReplayQueue(payload.originalQueueName);

    try {
      await targetQueue.add(payload.originalJobName, replayData, {
        jobId: replayJobId,
        attempts: payload.maxAttempts,
        backoff: { type: 'exponential', delay: 5_000 },
        removeOnComplete: { count: 1_000 },
        removeOnFail: { count: 500 },
      });
    } catch (err) {
      this.logger.error(
        `[DLQ] Failed to enqueue replay job ${replayJobId}: ${(err as Error).message}`,
      );
      throw new BadRequestException(
        `Failed to enqueue replay job: ${(err as Error).message}`,
      );
    }

    // Update DLQ job metadata with replay info
    try {
      const updatedPayload: DlqJobPayload = {
        ...payload,
        replayCount: newReplayCount,
        replayedFromDlqJobId: dlqJobId,
        replayedAt: now,
        replayedByAdminId: adminId ?? null,
        replayReason: dto.reason ?? null,
        replayAttempt: newReplayCount,
      };
      await job.updateData(updatedPayload);
    } catch (err) {
      // Non-fatal: replay was already enqueued; metadata update failure is logged only
      this.logger.warn(
        `[DLQ] Could not update DLQ job metadata for ${dlqJobId}: ${(err as Error).message}`,
      );
    }

    this.logger.log(
      `[DLQ] Replay enqueued: dlqJobId=${dlqJobId} replayJobId=${replayJobId} queue=${payload.originalQueueName} attempt=${newReplayCount} by=${adminId ?? 'system'}`,
    );

    return {
      success: true,
      replayJobId,
      originalQueueName: payload.originalQueueName,
      originalJobId: payload.originalJobId,
      replayCount: newReplayCount,
      warning,
    };
  }

  // ─── Poison detection ────────────────────────────────────────────────────────

  detectPoisonJob(payload: DlqJobPayload): PoisonCheckResult {
    // Replay count threshold
    if (payload.replayCount >= POISON_REPLAY_THRESHOLD) {
      return {
        isPoison: true,
        reason: `Job has been replayed ${payload.replayCount} times (threshold: ${POISON_REPLAY_THRESHOLD})`,
        warning: 'High replay count indicates a persistent failure.',
      };
    }

    // Permanent error keywords
    const errorText = payload.failedReason + ' ' + payload.stacktrace.join(' ');
    for (const keyword of POISON_ERROR_KEYWORDS) {
      if (errorText.includes(keyword)) {
        return {
          isPoison: true,
          reason: `Error contains permanent failure indicator: "${keyword}"`,
          warning: 'Replaying validation or schema errors is unlikely to succeed.',
        };
      }
    }

    // Unsupported queue (should not normally reach here)
    if (!SUPPORTED_REPLAY_QUEUES.has(payload.originalQueueName)) {
      return {
        isPoison: true,
        reason: `Unsupported original queue: "${payload.originalQueueName}"`,
        warning: 'Replay is blocked for unsupported queues.',
      };
    }

    // Missing job data
    if (!payload.originalJobData || Object.keys(payload.originalJobData).length === 0) {
      return {
        isPoison: true,
        reason: 'Original job data is empty or missing',
        warning: 'Replaying a job with no data is unlikely to succeed.',
      };
    }

    return { isPoison: false, reason: null };
  }

  // ─── Private helpers ─────────────────────────────────────────────────────────

  private getReplayQueue(queueName: DlqOriginalQueueName): Queue {
    switch (queueName) {
      case 'fulfillment':
        return this.fulfillmentQueue;
      case 'referrals':
        return this.referralQueue;
      case 'payments':
        return this.paymentsQueue;
      case 'reconciliation':
        return this.reconciliationQueue;
    }
  }

  private serializeSummary(job: Job): DlqJobSummary {
    const d = (job.data ?? {}) as Partial<DlqJobPayload>;
    return {
      jobId: String(job.id ?? ''),
      originalQueueName: d.originalQueueName ?? '',
      originalJobId: d.originalJobId ?? '',
      originalJobName: d.originalJobName ?? '',
      failedReason: d.failedReason ?? '',
      attemptsMade: d.attemptsMade ?? 0,
      maxAttempts: d.maxAttempts ?? 1,
      replayCount: d.replayCount ?? 0,
      failedAt: d.failedAt ?? '',
      capturedAt: d.capturedAt ?? new Date(job.timestamp ?? Date.now()).toISOString(),
      poison: d.poison ?? false,
      poisonReason: d.poisonReason ?? null,
      replayedAt: d.replayedAt ?? null,
    };
  }

  private serializeDetail(job: Job): DlqJobDetail {
    const summary = this.serializeSummary(job);
    const d = (job.data ?? {}) as Partial<DlqJobPayload>;
    return {
      ...summary,
      originalJobData: d.originalJobData ?? {},
      stacktrace: d.stacktrace ?? [],
      metadata: d.metadata ?? {},
      replayedFromDlqJobId: d.replayedFromDlqJobId ?? null,
      replayedByAdminId: d.replayedByAdminId ?? null,
      replayReason: d.replayReason ?? null,
      replayAttempt: d.replayAttempt ?? 0,
    };
  }
}
