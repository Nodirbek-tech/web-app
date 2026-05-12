import { adminHttpClient } from './admin-http-client'

// ─── Types ────────────────────────────────────────────────────────────────────

export type InventoryProviderType = 'INTERNAL' | 'MOCK' | 'FUTURE_TELEGRAM'
export type InventoryAccountStatus = 'ACTIVE' | 'PAUSED' | 'DRAINED'
export type InventoryLedgerEntryType = 'STOCK_IN' | 'RESERVE' | 'RELEASE' | 'DELIVER' | 'ADJUSTMENT'

export interface InventoryAccount {
  id: string
  name: string
  providerType: InventoryProviderType
  status: InventoryAccountStatus
  availableStars: number
  reservedStars: number
  deliveredStars: number
  lowBalanceThreshold: number
  metadata?: Record<string, unknown> | null
  createdAt: string
  updatedAt: string
  lowBalance?: boolean
  _count?: { ledgerEntries: number }
}

export interface InventorySummary {
  totalAvailableStars: number
  totalReservedStars: number
  totalDeliveredStars: number
  lowBalanceAccounts: number
  activeAccounts: number
}

export interface InventoryAccountsResponse {
  accounts: InventoryAccount[]
  summary: InventorySummary
}

export interface InventoryLedgerEntry {
  id: string
  inventoryAccountId: string
  type: InventoryLedgerEntryType
  amount: number
  referenceType?: string | null
  referenceId?: string | null
  balanceBefore: Record<string, unknown>
  balanceAfter: Record<string, unknown>
  metadata?: Record<string, unknown> | null
  createdAt: string
  inventoryAccount?: { id: string; name: string }
}

export interface InventoryLedgerResponse {
  items: InventoryLedgerEntry[]
  total: number
  page: number
  limit: number
}

export interface AdjustInventoryPayload {
  amount: number
  reason?: string
  referenceType?: string
  referenceId?: string
  metadata?: Record<string, unknown>
}

export interface GetLedgerParams {
  page?: number
  limit?: number
  accountId?: string
  type?: InventoryLedgerEntryType | ''
}

// ─── API Client ───────────────────────────────────────────────────────────────

export const adminInventoryApi = {
  getInventoryAccounts: async (): Promise<InventoryAccountsResponse> => {
    const res = await adminHttpClient.get<InventoryAccount[]>('/admin/inventory/accounts')
    const raw = res.data
    const accounts: InventoryAccount[] = Array.isArray(raw) ? raw : []

    const withLowBalance = accounts.map((acc) => ({
      ...acc,
      lowBalance: acc.availableStars <= acc.lowBalanceThreshold,
    }))

    const summary: InventorySummary = {
      totalAvailableStars: withLowBalance.reduce((s, a) => s + (a.availableStars ?? 0), 0),
      totalReservedStars: withLowBalance.reduce((s, a) => s + (a.reservedStars ?? 0), 0),
      totalDeliveredStars: withLowBalance.reduce((s, a) => s + (a.deliveredStars ?? 0), 0),
      lowBalanceAccounts: withLowBalance.filter((a) => a.lowBalance).length,
      activeAccounts: withLowBalance.filter((a) => a.status === 'ACTIVE').length,
    }

    return { accounts: withLowBalance, summary }
  },

  getInventoryLedger: async (params: GetLedgerParams = {}): Promise<InventoryLedgerResponse> => {
    const { page = 1, limit = 20, accountId, type } = params
    const offset = (page - 1) * limit

    const res = await adminHttpClient.get('/admin/inventory/ledger', {
      params: {
        limit,
        offset,
        ...(accountId ? { accountId } : {}),
        ...(type ? { type } : {}),
      },
    })

    const raw = res.data

    // Backend returns { data: [...], meta: { total, limit, offset } }
    if (raw && typeof raw === 'object' && 'data' in raw && 'meta' in raw) {
      const d = raw as { data: InventoryLedgerEntry[]; meta: { total: number } }
      return { items: d.data, total: d.meta.total, page, limit }
    }

    // Fallback: plain array
    const items: InventoryLedgerEntry[] = Array.isArray(raw) ? raw : []
    return { items, total: items.length, page, limit }
  },

  adjustInventoryAccount: async (
    accountId: string,
    payload: AdjustInventoryPayload,
  ): Promise<InventoryAccount> => {
    const res = await adminHttpClient.post<InventoryAccount>(
      `/admin/inventory/accounts/${accountId}/adjust`,
      payload,
    )
    return res.data
  },
}
