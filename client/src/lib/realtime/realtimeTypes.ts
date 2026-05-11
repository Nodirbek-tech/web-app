export enum RealtimeEventType {
  ORDER_STATUS_CHANGED = 'ORDER_STATUS_CHANGED',
  PAYMENT_STATUS_CHANGED = 'PAYMENT_STATUS_CHANGED',
  FULFILLMENT_STATUS_CHANGED = 'FULFILLMENT_STATUS_CHANGED',
  ADMIN_STATS_UPDATED = 'ADMIN_STATS_UPDATED',
  FAILED_ORDER_CREATED = 'FAILED_ORDER_CREATED',
  FAILED_PAYMENT_CREATED = 'FAILED_PAYMENT_CREATED',
  FAILED_FULFILLMENT_CREATED = 'FAILED_FULFILLMENT_CREATED',
  TELEGRAM_BALANCE_UPDATED = 'TELEGRAM_BALANCE_UPDATED',
  PROVIDER_STATUS_UPDATED = 'PROVIDER_STATUS_UPDATED',
  NOTIFICATION_CREATED = 'NOTIFICATION_CREATED',
  HEARTBEAT = 'HEARTBEAT',
}

export type RealtimeScope = 'USER' | 'ADMIN' | 'BOTH'

export interface RealtimeEvent {
  id: string
  type: RealtimeEventType
  scope: RealtimeScope
  orderNumber?: string
  telegramId?: string
  payload: Record<string, unknown>
  createdAt: string
}

export type SseStatus = 'connecting' | 'connected' | 'reconnecting' | 'disconnected'
