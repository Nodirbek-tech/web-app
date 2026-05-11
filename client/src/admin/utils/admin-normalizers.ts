import type { PaginatedResponse, PaginationMeta } from '../types/admin.types'

/**
 * Unwraps { success, data } wrapper from the backend's ResponseInterceptor.
 * The admin-http-client already does this, but this helper is a safety net.
 */
export function normalizeSingleResponse<T>(raw: unknown): T {
  if (raw === null || raw === undefined) throw new Error('Empty response')
  if (typeof raw === 'object' && raw !== null) {
    const r = raw as Record<string, unknown>
    if ('success' in r && 'data' in r) return r.data as T
  }
  return raw as T
}

/**
 * Normalizes varied list response shapes to a plain array.
 * Handles: T[], { data: T[] }, { items: T[] }, { results: T[] }, { data: { items: T[] } }
 */
export function normalizeArrayResponse<T>(raw: unknown): T[] {
  if (!raw) return []
  if (Array.isArray(raw)) return raw as T[]

  const r = raw as Record<string, unknown>

  // { data: [...] }
  if (Array.isArray(r.data)) return r.data as T[]

  // { items: [...] }
  if (Array.isArray(r.items)) return r.items as T[]

  // { results: [...] }
  if (Array.isArray(r.results)) return r.results as T[]

  // { data: { items: [...] } }
  if (r.data && typeof r.data === 'object') {
    const inner = r.data as Record<string, unknown>
    if (Array.isArray(inner.items)) return inner.items as T[]
    if (Array.isArray(inner.data)) return inner.data as T[]
  }

  return []
}

/**
 * Normalizes paginated response shapes.
 * Handles backends that use { data: [...], meta: { total, ... } }
 * and { items: [...], total, page, limit, totalPages }
 */
export function normalizePaginatedResponse<T>(raw: unknown): PaginatedResponse<T> {
  const empty: PaginatedResponse<T> = {
    data: [],
    meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
  }

  if (!raw) return empty

  const r = raw as Record<string, unknown>

  // { data: [...], meta: { page, limit, total, totalPages } }
  if (Array.isArray(r.data) && r.meta && typeof r.meta === 'object') {
    const meta = r.meta as Record<string, unknown>
    return {
      data: r.data as T[],
      meta: normalizeMeta(meta),
    }
  }

  // { items: [...], total, page, limit, totalPages }
  if (Array.isArray(r.items)) {
    return {
      data: r.items as T[],
      meta: normalizeMeta(r),
    }
  }

  // Plain array (no pagination)
  if (Array.isArray(r)) {
    return {
      data: r as unknown as T[],
      meta: { page: 1, limit: (r as unknown[]).length, total: (r as unknown[]).length, totalPages: 1 },
    }
  }

  return empty
}

function normalizeMeta(raw: Record<string, unknown>): PaginationMeta {
  return {
    page: Number(raw.page ?? raw.currentPage ?? 1),
    limit: Number(raw.limit ?? raw.pageSize ?? 20),
    total: Number(raw.total ?? raw.totalCount ?? 0),
    totalPages: Number(raw.totalPages ?? raw.pages ?? 0),
  }
}

/**
 * Safe accessor: returns undefined instead of throwing for nested paths.
 */
export function safeGet<T>(obj: unknown, ...keys: string[]): T | undefined {
  let current: unknown = obj
  for (const key of keys) {
    if (current === null || current === undefined || typeof current !== 'object') return undefined
    current = (current as Record<string, unknown>)[key]
  }
  return current as T
}
