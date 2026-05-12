export const QUEUE_NAMES = {
  DEMO: 'demo',
  PAYMENT: 'payments',
  FULFILLMENT: 'fulfillment',
  REFERRAL: 'referrals',
  RECONCILIATION: 'reconciliation',
  DLQ: 'dlq',
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

export const QUEUE_REDIS_TOKEN = 'QUEUE_REDIS_CLIENT';
export const QUEUE_DEMO_TOKEN = 'QUEUE_DEMO_QUEUE';
export const QUEUE_FULFILLMENT_TOKEN = 'QUEUE_FULFILLMENT_QUEUE';
export const QUEUE_REFERRALS_TOKEN = 'QUEUE_REFERRALS_QUEUE';
export const QUEUE_PAYMENTS_TOKEN = 'QUEUE_PAYMENTS_QUEUE';
export const QUEUE_RECONCILIATION_TOKEN = 'QUEUE_RECONCILIATION_QUEUE';
export const QUEUE_DLQ_TOKEN = 'QUEUE_DLQ_QUEUE';

export const DLQ_JOB_NAMES = {
  FAILED_JOB_CAPTURED: 'dlq:failed:captured',
  REPLAY_REQUESTED: 'dlq:replay:requested',
} as const;

export type DlqOriginalQueueName =
  | 'fulfillment'
  | 'referrals'
  | 'payments'
  | 'reconciliation';

export interface DlqJobPayload {
  originalQueueName: DlqOriginalQueueName;
  originalJobId: string;
  originalJobName: string;
  originalJobData: Record<string, unknown>;
  failedReason: string;
  stacktrace: string[];
  attemptsMade: number;
  maxAttempts: number;
  failedAt: string;
  capturedAt: string;
  replayCount: number;
  poison: boolean;
  poisonReason: string | null;
  metadata: Record<string, unknown>;
  replayedFromDlqJobId: string | null;
  replayedAt: string | null;
  replayedByAdminId: string | null;
  replayReason: string | null;
  replayAttempt: number;
}

export const FULFILLMENT_JOB_NAMES = {
  DELIVERY: 'fulfillment:delivery',
} as const;

export const REFERRAL_JOB_NAMES = {
  REWARD: 'referral:reward',
} as const;

export const PAYMENT_JOB_NAMES = {
  WEBHOOK_PROCESSING: 'payment:webhook:processing',
} as const;

export const RECONCILIATION_JOB_NAMES = {
  CHECK: 'reconciliation:check',
} as const;
