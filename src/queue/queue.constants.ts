export const QUEUE_NAMES = {
  DEMO: 'demo',
  PAYMENT: 'payments',
  FULFILLMENT: 'fulfillment',
  REFERRAL: 'referrals',
  RECONCILIATION: 'reconciliation',
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

export const QUEUE_REDIS_TOKEN = 'QUEUE_REDIS_CLIENT';
export const QUEUE_DEMO_TOKEN = 'QUEUE_DEMO_QUEUE';
export const QUEUE_FULFILLMENT_TOKEN = 'QUEUE_FULFILLMENT_QUEUE';
export const QUEUE_REFERRALS_TOKEN = 'QUEUE_REFERRALS_QUEUE';

export const FULFILLMENT_JOB_NAMES = {
  DELIVERY: 'fulfillment:delivery',
} as const;

export const REFERRAL_JOB_NAMES = {
  REWARD: 'referral:reward',
} as const;
