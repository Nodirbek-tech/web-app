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
