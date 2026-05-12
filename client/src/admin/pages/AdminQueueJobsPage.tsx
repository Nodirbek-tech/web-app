import { useCallback, useEffect, useRef, useState } from 'react'
import {
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Eye,
  Clock,
  Activity,
  CheckCircle2,
  XCircle,
  Loader2,
  X,
  type LucideIcon,
} from 'lucide-react'
import { AdminPageHeader } from '../components/AdminPageHeader'
import { AdminRefreshButton } from '../components/AdminRefreshButton'
import { AdminErrorState } from '../components/AdminErrorState'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
  adminQueuesApi,
  type AdminQueueName,
  type AdminQueueJobStatus,
  type AdminQueueJobSummary,
  type AdminQueueJobDetail,
  type QueueJobsResponse,
  type QueueJobCounts,
} from '../api/admin-queues.api'
import { fmtDateTimeShort, fmtDateTime, truncate } from '../utils/admin-formatters'
import { toast } from 'sonner'

// ─── Types ───────────────────────────────────────────────────────────────────

type QueueFilter = AdminQueueName | 'all'
type StatusFilter = AdminQueueJobStatus | 'all'

// ─── Constants ────────────────────────────────────────────────────────────────

const QUEUE_OPTIONS: { value: QueueFilter; label: string }[] = [
  { value: 'all', label: 'All Queues' },
  { value: 'demo', label: 'Demo' },
  { value: 'fulfillment', label: 'Fulfillment' },
  { value: 'referrals', label: 'Referrals' },
  { value: 'payments', label: 'Payments' },
  { value: 'reconciliation', label: 'Reconciliation' },
  { value: 'dlq', label: 'DLQ' },
]

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All Statuses' },
  { value: 'waiting', label: 'Waiting' },
  { value: 'active', label: 'Active' },
  { value: 'completed', label: 'Completed' },
  { value: 'failed', label: 'Failed' },
  { value: 'delayed', label: 'Delayed' },
  { value: 'paused', label: 'Paused' },
]

const POLL_INTERVAL_MS = 12_000

// ─── Status Badge ─────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: AdminQueueJobStatus }) {
  const styles: Record<AdminQueueJobStatus, string> = {
    waiting: 'bg-zinc-700 text-zinc-300',
    active: 'bg-blue-500/20 text-blue-400 border border-blue-500/30',
    completed: 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30',
    failed: 'bg-red-500/20 text-red-400 border border-red-500/30',
    delayed: 'bg-amber-500/20 text-amber-400 border border-amber-500/30',
    paused: 'bg-zinc-600/40 text-zinc-400 border border-zinc-600/40',
  }
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${styles[status] ?? 'bg-zinc-700 text-zinc-300'}`}>
      {status}
    </span>
  )
}

// ─── Stats Card ───────────────────────────────────────────────────────────────

function StatCard({
  label,
  value,
  icon: Icon,
  highlight,
}: {
  label: string
  value: number
  icon: LucideIcon
  highlight?: 'danger' | 'info' | 'success'
}) {
  const colorMap = {
    danger: 'text-red-400',
    info: 'text-blue-400',
    success: 'text-emerald-400',
  }
  const bgMap = {
    danger: value > 0 ? 'border-red-500/30 bg-red-950/20' : 'border-zinc-800 bg-zinc-900',
    info: value > 0 ? 'border-blue-500/20 bg-blue-950/10' : 'border-zinc-800 bg-zinc-900',
    success: 'border-zinc-800 bg-zinc-900',
  }
  const textColor = highlight && value > 0 ? colorMap[highlight] : 'text-zinc-200'
  const borderBg = highlight ? bgMap[highlight] : 'border-zinc-800 bg-zinc-900'

  return (
    <div className={`flex items-center gap-3 p-4 rounded-xl border ${borderBg}`}>
      <Icon size={20} className={`flex-shrink-0 ${highlight && value > 0 ? textColor : 'text-zinc-500'}`} />
      <div>
        <p className={`text-2xl font-bold tabular-nums ${textColor}`}>{value.toLocaleString()}</p>
        <p className="text-xs text-zinc-500 mt-0.5">{label}</p>
      </div>
    </div>
  )
}

// ─── Filter Select ────────────────────────────────────────────────────────────

function FilterSelect<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string }[]
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as T)}
      className="bg-zinc-800 border border-zinc-700 text-zinc-200 text-sm rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  )
}

// ─── Job Detail Modal ────────────────────────────────────────────────────────

function JobDetailModal({
  queueName,
  jobId,
  onClose,
  onRetrySuccess,
}: {
  queueName: AdminQueueName
  jobId: string
  onClose: () => void
  onRetrySuccess: () => void
}) {
  const [detail, setDetail] = useState<AdminQueueJobDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [retrying, setRetrying] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    adminQueuesApi
      .getJobDetail(queueName, jobId)
      .then((d) => { if (!cancelled) setDetail(d) })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load job') })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [queueName, jobId])

  const handleRetry = async () => {
    if (!detail || detail.status !== 'failed') return
    const confirmed = window.confirm(`Retry job ${detail.id} in queue "${queueName}"?`)
    if (!confirmed) return
    setRetrying(true)
    try {
      await adminQueuesApi.retryJob(queueName, detail.id)
      toast.success(`Job ${detail.id} queued for retry`)
      onRetrySuccess()
      onClose()
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Retry failed')
    } finally {
      setRetrying(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="relative w-full max-w-2xl max-h-[90vh] flex flex-col bg-zinc-900 border border-zinc-700 rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-zinc-800 flex-shrink-0">
          <div>
            <h2 className="text-base font-semibold text-white">Job Detail</h2>
            <p className="text-xs text-zinc-500 font-mono mt-0.5">
              {queueName} / {jobId}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-zinc-500 hover:text-white transition-colors p-1"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {loading && (
            <div className="flex items-center justify-center h-40">
              <Loader2 size={24} className="animate-spin text-zinc-500" />
            </div>
          )}
          {error && <p className="text-sm text-red-400">{error}</p>}
          {detail && (
            <>
              {/* Summary rows */}
              <div className="space-y-0 rounded-xl border border-zinc-800 overflow-hidden">
                {[
                  ['Queue', <span className="font-mono text-primary text-xs">{detail.queue}</span>],
                  ['Job ID', <span className="font-mono text-xs">{detail.id}</span>],
                  ['Name', <span className="font-mono text-xs">{detail.name}</span>],
                  ['Status', <StatusBadge status={detail.status} />],
                  ['Attempts', `${detail.attemptsMade} / ${detail.maxAttempts}`],
                  ['Progress', String(typeof detail.progress === 'object' ? JSON.stringify(detail.progress) : detail.progress)],
                  ['Created', fmtDateTime(detail.timestamp)],
                  ['Processed', fmtDateTime(detail.processedOn)],
                  ['Finished', fmtDateTime(detail.finishedOn)],
                ].map(([label, value]) => (
                  <div key={String(label)} className="flex items-start justify-between gap-4 px-4 py-2.5 border-b border-zinc-800 last:border-0">
                    <span className="text-xs text-zinc-500 flex-shrink-0 w-24">{label}</span>
                    <span className="text-xs text-zinc-200 text-right">{value}</span>
                  </div>
                ))}
              </div>

              {detail.failedReason && (
                <div className="rounded-xl border border-red-500/30 bg-red-950/20 p-4">
                  <p className="text-xs font-semibold text-red-400 mb-1">Failed Reason</p>
                  <p className="text-xs text-red-300 font-mono break-all">{detail.failedReason}</p>
                </div>
              )}

              {detail.stacktrace.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-zinc-400 mb-2">Stack Trace</p>
                  <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3 max-h-40 overflow-y-auto">
                    {detail.stacktrace.map((line, i) => (
                      <p key={i} className="text-xs font-mono text-zinc-400 whitespace-pre-wrap break-all leading-5">
                        {line}
                      </p>
                    ))}
                  </div>
                </div>
              )}

              {([
                ['Job Data', detail.data],
                ['Return Value', detail.returnvalue],
                ['Options', detail.opts],
              ] as [string, unknown][]).map(([label, value]) => (
                <div key={String(label)}>
                  <p className="text-xs font-semibold text-zinc-400 mb-2">{label}</p>
                  <pre className="rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-xs text-zinc-300 font-mono overflow-x-auto max-h-48 overflow-y-auto whitespace-pre-wrap break-all">
                    {JSON.stringify(value, null, 2)}
                  </pre>
                </div>
              ))}
            </>
          )}
        </div>

        {/* Footer */}
        {detail && (
          <div className="flex items-center justify-end gap-3 p-4 border-t border-zinc-800 flex-shrink-0">
            <Button variant="outline" size="sm" onClick={onClose}>
              Close
            </Button>
            {detail.status === 'failed' && (
              <Button
                size="sm"
                onClick={handleRetry}
                disabled={retrying}
                className="gap-1.5"
              >
                {retrying ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <RotateCcw size={13} />
                )}
                Retry Job
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export function AdminQueueJobsPage() {
  const [data, setData] = useState<QueueJobsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [queueFilter, setQueueFilter] = useState<QueueFilter>('all')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [page, setPage] = useState(1)
  const [retryingId, setRetryingId] = useState<string | null>(null)

  const [detailTarget, setDetailTarget] = useState<{ queue: AdminQueueName; jobId: string } | null>(null)

  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const load = useCallback(
    async (p = page) => {
      setLoading(true)
      setError(null)
      try {
        const result = await adminQueuesApi.getJobs({
          queue: queueFilter,
          status: statusFilter,
          page: p,
          limit: 20,
        })
        setData(result)
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Failed to load jobs')
      } finally {
        setLoading(false)
      }
    },
    [queueFilter, statusFilter, page],
  )

  // Reset to page 1 when filters change
  useEffect(() => {
    setPage(1)
  }, [queueFilter, statusFilter])

  useEffect(() => {
    load(page)
  }, [queueFilter, statusFilter, page]) // eslint-disable-line react-hooks/exhaustive-deps

  // Polling
  useEffect(() => {
    pollRef.current = setInterval(() => {
      load(page)
    }, POLL_INTERVAL_MS)
    return () => {
      if (pollRef.current) clearInterval(pollRef.current)
    }
  }, [load, page])

  const handleRetry = async (job: AdminQueueJobSummary) => {
    if (job.status !== 'failed') return
    const confirmed = window.confirm(`Retry job ${job.id} in queue "${job.queue}"?`)
    if (!confirmed) return
    setRetryingId(job.id)
    try {
      await adminQueuesApi.retryJob(job.queue, job.id)
      toast.success(`Job ${job.id} queued for retry`)
      load(page)
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Retry failed')
    } finally {
      setRetryingId(null)
    }
  }

  // Resolve stats for current queue filter
  const currentStats: QueueJobCounts | null = data
    ? queueFilter === 'all'
      ? data.stats.total
      : data.stats[queueFilter]
    : null

  const { pagination } = data ?? {}

  return (
    <div className="p-6">
      <AdminPageHeader
        title="Queue Jobs"
        description="Monitor BullMQ jobs for demo, fulfillment, and referral queues."
        actions={
          <AdminRefreshButton
            onClick={() => load(page)}
            loading={loading}
          />
        }
      />

      {error && !data && <AdminErrorState message={error} onRetry={() => load(page)} />}

      {/* Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        <StatCard
          label="Waiting"
          value={currentStats?.waiting ?? 0}
          icon={Clock}
        />
        <StatCard
          label="Active"
          value={currentStats?.active ?? 0}
          icon={Activity}
          highlight="info"
        />
        <StatCard
          label="Completed"
          value={currentStats?.completed ?? 0}
          icon={CheckCircle2}
          highlight="success"
        />
        <StatCard
          label="Failed"
          value={currentStats?.failed ?? 0}
          icon={XCircle}
          highlight="danger"
        />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <FilterSelect
          value={queueFilter}
          onChange={(v) => setQueueFilter(v)}
          options={QUEUE_OPTIONS}
        />
        <FilterSelect
          value={statusFilter}
          onChange={(v) => setStatusFilter(v)}
          options={STATUS_OPTIONS}
        />
        {loading && <Loader2 size={15} className="animate-spin text-zinc-500" />}
      </div>

      {/* Table */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold text-zinc-300">
            Jobs
            {pagination && (
              <span className="ml-2 text-zinc-500 font-normal">
                ({pagination.total} total)
              </span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-800">
                  {['Queue', 'Job ID', 'Name', 'Status', 'Attempts', 'Created', 'Processed', 'Error', 'Actions'].map(
                    (h) => (
                      <th
                        key={h}
                        className="text-left text-xs font-medium text-zinc-500 px-4 py-3 whitespace-nowrap"
                      >
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {!loading && (!data?.items.length) && (
                  <tr>
                    <td colSpan={9} className="px-4 py-12 text-center text-sm text-zinc-500">
                      No jobs found
                    </td>
                  </tr>
                )}
                {loading && !data?.items.length && (
                  <tr>
                    <td colSpan={9} className="px-4 py-12 text-center">
                      <Loader2 size={20} className="animate-spin text-zinc-600 mx-auto" />
                    </td>
                  </tr>
                )}
                {data?.items.map((job) => (
                  <tr
                    key={`${job.queue}-${job.id}`}
                    className="border-b border-zinc-800/60 hover:bg-zinc-800/30 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <span className="font-mono text-xs text-primary">{job.queue}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-mono text-xs text-zinc-400">{truncate(job.id, 16)}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-mono text-xs text-zinc-300">{truncate(job.name, 24)}</span>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={job.status} />
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-400 tabular-nums">
                      {job.attemptsMade}/{job.maxAttempts}
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-400 whitespace-nowrap">
                      {fmtDateTimeShort(job.timestamp)}
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-400 whitespace-nowrap">
                      {fmtDateTimeShort(job.processedOn)}
                    </td>
                    <td className="px-4 py-3 max-w-[160px]">
                      {job.failedReason ? (
                        <span className="text-xs text-red-400 font-mono truncate block" title={job.failedReason}>
                          {truncate(job.failedReason, 28)}
                        </span>
                      ) : (
                        <span className="text-zinc-600 text-xs">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => setDetailTarget({ queue: job.queue, jobId: job.id })}
                          className="p-1.5 rounded-lg text-zinc-500 hover:text-white hover:bg-zinc-700 transition-colors"
                          title="View detail"
                        >
                          <Eye size={13} />
                        </button>
                        {job.status === 'failed' && (
                          <button
                            onClick={() => handleRetry(job)}
                            disabled={retryingId === job.id}
                            className="p-1.5 rounded-lg text-zinc-500 hover:text-amber-400 hover:bg-amber-500/10 transition-colors disabled:opacity-40"
                            title="Retry job"
                          >
                            {retryingId === job.id ? (
                              <Loader2 size={13} className="animate-spin" />
                            ) : (
                              <RotateCcw size={13} />
                            )}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {pagination && pagination.totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-zinc-800">
              <p className="text-xs text-zinc-500">
                Page {pagination.page} of {pagination.totalPages} &middot; {pagination.total} jobs
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={pagination.page <= 1 || loading}
                  className="p-1.5 rounded-lg text-zinc-500 hover:text-white hover:bg-zinc-800 transition-colors disabled:opacity-40"
                >
                  <ChevronLeft size={15} />
                </button>
                <span className="text-xs text-zinc-400 tabular-nums min-w-[3rem] text-center">
                  {pagination.page} / {pagination.totalPages}
                </span>
                <button
                  onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                  disabled={pagination.page >= pagination.totalPages || loading}
                  className="p-1.5 rounded-lg text-zinc-500 hover:text-white hover:bg-zinc-800 transition-colors disabled:opacity-40"
                >
                  <ChevronRight size={15} />
                </button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Polling indicator */}
      <div className="mt-4 flex items-center gap-2 text-xs text-zinc-600">
        <RefreshCw size={12} />
        <span>Auto-refreshes every {POLL_INTERVAL_MS / 1000}s</span>
      </div>

      {/* Job detail modal */}
      {detailTarget && (
        <JobDetailModal
          queueName={detailTarget.queue}
          jobId={detailTarget.jobId}
          onClose={() => setDetailTarget(null)}
          onRetrySuccess={() => load(page)}
        />
      )}
    </div>
  )
}
