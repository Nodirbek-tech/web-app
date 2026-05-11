import { ChevronLeft, ChevronRight } from 'lucide-react'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { AdminLoadingState } from './AdminLoadingState'
import { AdminEmptyState } from './AdminEmptyState'
import { AdminErrorState } from './AdminErrorState'
import type { PaginationMeta } from '../types/admin.types'

export interface AdminColumn<T> {
  key: string
  header: string
  width?: string
  render: (row: T) => React.ReactNode
}

interface AdminDataTableProps<T> {
  columns: AdminColumn<T>[]
  data: T[]
  loading?: boolean
  error?: string | null
  onRetry?: () => void
  emptyTitle?: string
  emptyDescription?: string
  pagination?: PaginationMeta
  onPageChange?: (page: number) => void
  className?: string
}

export function AdminDataTable<T>({
  columns,
  data,
  loading,
  error,
  onRetry,
  emptyTitle = 'No data found',
  emptyDescription,
  pagination,
  onPageChange,
  className,
}: AdminDataTableProps<T>) {
  if (loading) return <AdminLoadingState rows={5} />

  if (error) {
    return <AdminErrorState message={error} onRetry={onRetry} />
  }

  if (data.length === 0) {
    return <AdminEmptyState title={emptyTitle} description={emptyDescription} />
  }

  return (
    <div className={className}>
      <div className="rounded-xl border border-zinc-800 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map((col) => (
                <TableHead key={col.key} style={col.width ? { width: col.width } : undefined}>
                  {col.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((row, i) => (
              <TableRow key={i}>
                {columns.map((col) => (
                  <TableCell key={col.key}>{col.render(row)}</TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <p className="text-sm text-zinc-500">
            {pagination.total} total · page {pagination.page} of {pagination.totalPages}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon-sm"
              disabled={pagination.page <= 1}
              onClick={() => onPageChange?.(pagination.page - 1)}
            >
              <ChevronLeft size={14} />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => onPageChange?.(pagination.page + 1)}
            >
              <ChevronRight size={14} />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
