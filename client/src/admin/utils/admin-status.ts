export type StatusColor = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'purple'

interface StatusConfig {
  label: string
  color: StatusColor
}

const ORDER_STATUS_MAP: Record<string, StatusConfig> = {
  PENDING_PAYMENT: { label: 'Awaiting Payment', color: 'warning' },
  PROCESSING: { label: 'Processing', color: 'info' },
  PAID: { label: 'Paid', color: 'info' },
  FULFILLING: { label: 'Fulfilling', color: 'purple' },
  COMPLETED: { label: 'Completed', color: 'success' },
  FAILED: { label: 'Failed', color: 'danger' },
  REFUND_REQUIRED: { label: 'Refund Required', color: 'danger' },
  CANCELLED: { label: 'Cancelled', color: 'neutral' },
  REFUNDED: { label: 'Refunded', color: 'neutral' },
}

const PAYMENT_STATUS_MAP: Record<string, StatusConfig> = {
  PENDING: { label: 'Pending', color: 'warning' },
  INITIATED: { label: 'Initiated', color: 'info' },
  SUCCESS: { label: 'Success', color: 'success' },
  FAILED: { label: 'Failed', color: 'danger' },
  CANCELLED: { label: 'Cancelled', color: 'neutral' },
  REFUNDED: { label: 'Refunded', color: 'neutral' },
  EXPIRED: { label: 'Expired', color: 'neutral' },
}

const FULFILLMENT_STATUS_MAP: Record<string, StatusConfig> = {
  PENDING: { label: 'Pending', color: 'warning' },
  IN_PROGRESS: { label: 'In Progress', color: 'info' },
  COMPLETED: { label: 'Completed', color: 'success' },
  FAILED: { label: 'Failed', color: 'danger' },
  CANCELLED: { label: 'Cancelled', color: 'neutral' },
  MAX_RETRIES_EXCEEDED: { label: 'Max Retries', color: 'danger' },
}

const PROVIDER_HEALTH_MAP: Record<string, StatusConfig> = {
  HEALTHY: { label: 'Healthy', color: 'success' },
  DEGRADED: { label: 'Degraded', color: 'warning' },
  UNHEALTHY: { label: 'Unhealthy', color: 'danger' },
}

export function getOrderStatusConfig(status: string): StatusConfig {
  return ORDER_STATUS_MAP[status] ?? { label: status, color: 'neutral' }
}

export function getPaymentStatusConfig(status: string): StatusConfig {
  return PAYMENT_STATUS_MAP[status] ?? { label: status, color: 'neutral' }
}

export function getFulfillmentStatusConfig(status: string): StatusConfig {
  return FULFILLMENT_STATUS_MAP[status] ?? { label: status, color: 'neutral' }
}

export function getProviderHealthConfig(status: string): StatusConfig {
  return PROVIDER_HEALTH_MAP[status] ?? { label: status, color: 'neutral' }
}

export const COLOR_CLASSES: Record<StatusColor, string> = {
  success: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/20',
  warning: 'bg-amber-500/15 text-amber-400 border-amber-500/20',
  danger: 'bg-red-500/15 text-red-400 border-red-500/20',
  info: 'bg-sky-500/15 text-sky-400 border-sky-500/20',
  neutral: 'bg-zinc-700/40 text-zinc-400 border-zinc-700/40',
  purple: 'bg-violet-500/15 text-violet-400 border-violet-500/20',
}

export function isFulfillmentRetryable(status: string): boolean {
  return ['FAILED', 'MAX_RETRIES_EXCEEDED'].includes(status)
}

export function isOrderFailed(status: string): boolean {
  return ['FAILED', 'REFUND_REQUIRED'].includes(status)
}
