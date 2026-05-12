import { useCallback, useEffect, useRef, useState } from 'react'
import {
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Eye,
  X,
  Loader2,
  AlertTriangle,
  Shield,
  CheckCircle2,
} from 'lucide-react'
import { AdminPageHeader } from '../components/AdminPageHeader'
import { AdminRefreshButton } from '../components/AdminRefreshButton'
import { AdminErrorState } from '../components/AdminErrorState'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
  adminDlqApi,
  type DlqJobSummary,
  type DlqJobDetail,
  type DlqJobsResponse,
  type DlqOriginalQueueName,
} from '../api/admin-dlq.api'
import { fmtDateTime, fmtDateTimeShort, truncate } from '../utils/admin-formatters'
import { toast } from 'sonner'

// ─── Constants ────────────────────────────────────────────────────────────────

const QUEUE_FILTER_OPTIONS: { value: DlqOriginalQueueName | ''; label: string }[] = [
  { value: '', label: 'All Queues' },
  { value: 'fulfillment', label: 'Fulfillment' },
  { value: 'referrals', label: 'Referrals' },
  { value: 'payments', label: 'Payments' },
  { value: 'reconciliation', label: 'Reconciliation' },
]

const REPLAYED_OPTIONS = [
  { value: '', label: 'All' },
  { value: 'false', label: 'Not Replayed' },
  { value: 'true', label: 'Replayed' },
]

const POISON_OPTIONS = [
  { value: '', label: 'All' },
  { value: 'false', label: 'Healthy' },
  { value: 'true', label: 'Poison Only' },
]

const QUEUE_BADGE_COLORS: Record<string, string> = {
  fulfillment: 'bg-blue-500/20 text-blue-400 border border-blue-500/30',
  referrals: 'bg-purple-500/20 text-purple-400 border border-purple-500/30',
  payments: 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30',
  reconciliation: 'bg-amber-500/20 text-amber-400 border border-amber-500/30',
}

// ─── Subcomponents ────────────────────────────────────────────────────────────

function QueueBadge({ name }: { name: string }) {
  const cls = QUEUE_BADGE_COLORS[name] ?? 'bg-zinc-700 text-zinc-300'
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${cls}`}>
      {name}
    </span>
  )
}

function PoisonBadge({ poison, reason }: { poison: boolean; reason?: string | null }) {
  if (!poison) return null
  return (
    <span
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-red-500/20 text-red-400 border border-red-500/30"
      title={reason ?? 'Poison job detected'}
    >
      <AlertTriangle size={10} />
      Poison
    </span>
  )
}

function ReplayBadge({ count }: { count: number }) {
  if (count === 0) return <span className="text-zinc-600 text-xs">—</span>
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-amber-500/20 text-amber-400 border border-amber-500/30">
      ×{count}
    </span>
  )
}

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

// ─── Detail Modal ─────────────────────────────────────────────────────────────

function DlqDetailModal({
  jobId,
  onClose,
  onReplaySuccess,
}: {
  jobId: string
  onClose: () => void
  onReplaySuccess: () => void
}) {
  const [detail, setDetail] = useState<DlqJobDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [replaying, setReplaying] = useState(false)
  const [replayReason, setReplayReason] = useState('')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    adminDlqApi
      .getDlqJob(jobId)
      .then((d) => { if (!cancelled) setDetail(d) })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load job') })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [jobId])

  const handleReplay = async () => {
    if (!detail) return
    const confirmed = window.confirm(
      'Replay creates a new safe queue job and relies on backend idempotency protections.\n\nProceed with replay?',
    )
    if (!confirmed) return
    setReplaying(true)
    try {
      const result = await adminDlqApi.replayDlqJob(detail.jobId, {
        reason: replayReason || undefined,
      })
      if (result.warning) {
        toast.warning(`Replay enqueued with warning: ${result.warning}`)
      } else {
        toast.success(`Replay job enqueued: ${result.replayJobId}`)
      }
      onReplaySuccess()
      onClose()
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Replay failed')
    } finally {
      setReplaying(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="relative w-full max-w-2xl max-h-[90vh] flex flex-col bg-zinc-900 border border-zinc-700 rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-zinc-800 flex-shrink-0">
          <div>
            <h2 className="text-base font-semibold text-white">DLQ Job Detail</h2>
            <p className="text-xs text-zinc-500 font-mono mt-0.5">{jobId}</p>
          </div>
          <button onClick={onClose} className="text-zinc-500 hover:text-white transition-colors p-1">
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
              {/* Badges row */}
              <div className="flex flex-wrap gap-2">
                <QueueBadge name={detail.originalQueueName} />
                {detail.poison && <PoisonBadge poison={detail.poison} reason={detail.poisonReason} />}
                {detail.replayCount > 0 && (
                  <span className="text-xs text-amber-400 bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 rounded">
                    Replayed ×{detail.replayCount}
                  </span>
                )}
              </div>

              {/* Summary table */}
              <div className="space-y-0 rounded-xl border border-zinc-800 overflow-hidden">
                {([
                  ['Original Queue', <QueueBadge name={detail.originalQueueName} />],
                  ['Original Job ID', <span className="font-mono text-xs break-all">{detail.originalJobId}</span>],
                  ['Job Name', <span className="font-mono text-xs">{detail.originalJobName}</span>],
                  ['Attempts', `${detail.attemptsMade} / ${detail.maxAttempts}`],
                  ['Failed At', fmtDateTime(detail.failedAt)],
                  ['Captured At', fmtDateTime(detail.capturedAt)],
                  ['Replay Count', String(detail.replayCount)],
                  ...(detail.replayedAt ? [['Last Replayed', fmtDateTime(detail.replayedAt)] as [string, React.ReactNode]] : []),
                  ...(detail.replayReason ? [['Replay Reason', detail.replayReason] as [string, React.ReactNode]] : []),
                ] as [string, React.ReactNode][]).map(([label, value]) => (
                  <div key={label} className="flex items-start justify-between gap-4 px-4 py-2.5 border-b border-zinc-800 last:border-0">
                    <span className="text-xs text-zinc-500 flex-shrink-0 w-32">{label}</span>
                    <span className="text-xs text-zinc-200 text-right">{value}</span>
                  </div>
                ))}
              </div>

              {/* Failure reason */}
              {detail.failedReason && (
                <div className="rounded-xl border border-red-500/30 bg-red-950/20 p-4">
                  <p className="text-xs font-semibold text-red-400 mb-1">Failure Reason</p>
                  <p className="text-xs text-red-300 font-mono break-all">{detail.failedReason}</p>
                </div>
              )}

              {/* Poison warning */}
              {detail.poison && detail.poisonReason && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-4">
                  <p className="text-xs font-semibold text-amber-400 mb-1 flex items-center gap-1.5">
                    <AlertTriangle size={12} />
                    Poison Warning
                  </p>
                  <p className="text-xs text-amber-300">{detail.poisonReason}</p>
                </div>
              )}

              {/* Stack trace */}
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

              {/* Original job data */}
              <div>
                <p className="text-xs font-semibold text-zinc-400 mb-2">Original Job Data</p>
                <pre className="rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-xs text-zinc-300 font-mono overflow-x-auto max-h-48 overflow-y-auto whitespace-pre-wrap break-all">
                  {JSON.stringify(detail.originalJobData, null, 2)}
                </pre>
              </div>

              {/* Replay reason input */}
              <div>
                <label className="text-xs font-semibold text-zinc-400 mb-1.5 block">
                  Replay Reason (optional)
                </label>
                <input
                  type="text"
                  value={replayReason}
                  onChange={(e) => setReplayReason(e.target.value)}
                  maxLength={500}
                  placeholder="Why are you replaying this job?"
                  className="w-full bg-zinc-800 border border-zinc-700 text-zinc-200 text-sm rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-primary placeholder-zinc-600"
                />
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        {detail && (
          <div className="flex items-center justify-between gap-3 p-4 border-t border-zinc-800 flex-shrink-0">
            <p className="text-xs text-zinc-600">
              Replay creates a new safe queue job. Idempotency is enforced by the worker.
            </p>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={onClose}>
                Close
              </Button>
              <Button
                size="sm"
                onClick={handleReplay}
                disabled={replaying}
                className="gap-1.5"
              >
                {replaying ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <RotateCcw size={13} />
                )}
                Replay
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export function AdminDLQPage() {
  const [data, setData] = useState<DlqJobsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [queueFilter, setQueueFilter] = useState<DlqOriginalQueueName | ''>('')
  const [replayedFilter, setReplayedFilter] = useState('')
  const [poisonFilter, setPoisonFilter] = useState('')
  const [search, setSearch] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [page, setPage] = useState(1)

  const [detailJobId, setDetailJobId] = useState<string | null>(null)
  const [replayingId, setReplayingId] = useState<string | null>(null)

  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const load = useCallback(
    async (p = page) => {
      setLoading(true)
      setError(null)
      try {
        const result = await adminDlqApi.listDlqJobs({
          page: p,
          limit: 20,
          originalQueueName: queueFilter || undefined,
          replayed: replayedFilter ? replayedFilter === 'true' : undefined,
          poison: poisonFilter ? poisonFilter === 'true' : undefined,
          search: search || undefined,
        })
        setData(result)
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Failed to load DLQ jobs')
      } finally {
        setLoading(false)
      }
    },
    [queueFilter, replayedFilter, poisonFilter, search, page],
  )

  // Reset page when filters change
  useEffect(() => {
    setPage(1)
  }, [queueFilter, replayedFilter, poisonFilter, search])

  useEffect(() => {
    load(page)
  }, [queueFilter, replayedFilter, poisonFilter, search, page]) // eslint-disable-line react-hooks/exhaustive-deps

  // Debounce search input
  const handleSearchChange = (value: string) => {
    setSearchInput(value)
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current)
    searchDebounceRef.current = setTimeout(() => setSearch(value), 400)
  }

  const handleQuickReplay = async (job: DlqJobSummary) => {
    const confirmed = window.confirm(
      `Replay job "${job.originalJobId}" from queue "${job.originalQueueName}"?\n\nReplay creates a new safe queue job and relies on backend idempotency protections.`,
    )
    if (!confirmed) return
    setReplayingId(job.jobId)
    try {
      const result = await adminDlqApi.replayDlqJob(job.jobId)
      if (result.warning) {
        toast.warning(`Replay enqueued with warning: ${result.warning}`)
      } else {
        toast.success(`Replay enqueued: ${result.replayJobId}`)
      }
      load(page)
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Replay failed')
    } finally {
      setReplayingId(null)
    }
  }

  const { pagination } = data ?? {}
  const totalItems = data?.pagination.total ?? 0
  const poisonCount = data?.items.filter((j) => j.poison).length ?? 0

  return (
    <div className="p-6">
      <AdminPageHeader
        title="Dead Letter Queue"
        description="Inspect and replay failed jobs captured after max retry attempts."
        actions={<AdminRefreshButton onClick={() => load(page)} loading={loading} />}
      />

      {error && !data && <AdminErrorState message={error} onRetry={() => load(page)} />}

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-6">
        <div className="flex items-center gap-3 p-4 rounded-xl border border-zinc-800 bg-zinc-900">
          <Shield size={20} className="flex-shrink-0 text-zinc-500" />
          <div>
            <p className="text-2xl font-bold tabular-nums text-zinc-200">{totalItems}</p>
            <p className="text-xs text-zinc-500 mt-0.5">Total Captured</p>
          </div>
        </div>
        <div className={`flex items-center gap-3 p-4 rounded-xl border ${poisonCount > 0 ? 'border-red-500/30 bg-red-950/20' : 'border-zinc-800 bg-zinc-900'}`}>
          <AlertTriangle size={20} className={`flex-shrink-0 ${poisonCount > 0 ? 'text-red-400' : 'text-zinc-500'}`} />
          <div>
            <p className={`text-2xl font-bold tabular-nums ${poisonCount > 0 ? 'text-red-400' : 'text-zinc-200'}`}>{poisonCount}</p>
            <p className="text-xs text-zinc-500 mt-0.5">Poison (page)</p>
          </div>
        </div>
        <div className="flex items-center gap-3 p-4 rounded-xl border border-zinc-800 bg-zinc-900">
          <CheckCircle2 size={20} className="flex-shrink-0 text-zinc-500" />
          <div>
            <p className="text-2xl font-bold tabular-nums text-zinc-200">
              {data?.items.filter((j) => j.replayCount > 0).length ?? 0}
            </p>
            <p className="text-xs text-zinc-500 mt-0.5">Replayed (page)</p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <FilterSelect
          value={queueFilter}
          onChange={(v) => setQueueFilter(v as DlqOriginalQueueName | '')}
          options={QUEUE_FILTER_OPTIONS}
        />
        <FilterSelect
          value={replayedFilter}
          onChange={setReplayedFilter}
          options={REPLAYED_OPTIONS}
        />
        <FilterSelect
          value={poisonFilter}
          onChange={setPoisonFilter}
          options={POISON_OPTIONS}
        />
        <input
          type="text"
          value={searchInput}
          onChange={(e) => handleSearchChange(e.target.value)}
          placeholder="Search by job ID or error…"
          className="bg-zinc-800 border border-zinc-700 text-zinc-200 text-sm rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-primary placeholder-zinc-600 min-w-[200px]"
        />
        {loading && <Loader2 size={15} className="animate-spin text-zinc-500" />}
      </div>

      {/* Table */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold text-zinc-300">
            Failed Jobs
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
                  {[
                    'Captured At',
                    'Original Queue',
                    'Job Name',
                    'Original Job ID',
                    'Failure Reason',
                    'Attempts',
                    'Replays',
                    'Status',
                    'Actions',
                  ].map((h) => (
                    <th
                      key={h}
                      className="text-left text-xs font-medium text-zinc-500 px-4 py-3 whitespace-nowrap"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {!loading && !data?.items.length && (
                  <tr>
                    <td colSpan={9} className="px-4 py-12 text-center text-sm text-zinc-500">
                      No DLQ jobs found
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
                    key={job.jobId}
                    className={`border-b border-zinc-800/60 hover:bg-zinc-800/30 transition-colors ${job.poison ? 'bg-red-950/10' : ''}`}
                  >
                    <td className="px-4 py-3 text-xs text-zinc-400 whitespace-nowrap">
                      {fmtDateTimeShort(job.capturedAt)}
                    </td>
                    <td className="px-4 py-3">
                      <QueueBadge name={job.originalQueueName} />
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-mono text-xs text-zinc-300">
                        {truncate(job.originalJobName, 24)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-mono text-xs text-zinc-400">
                        {truncate(job.originalJobId, 20)}
                      </span>
                    </td>
                    <td className="px-4 py-3 max-w-[180px]">
                      <span
                        className="text-xs text-red-400 font-mono truncate block"
                        title={job.failedReason}
                      >
                        {truncate(job.failedReason, 32)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-400 tabular-nums">
                      {job.attemptsMade}/{job.maxAttempts}
                    </td>
                    <td className="px-4 py-3">
                      <ReplayBadge count={job.replayCount} />
                    </td>
                    <td className="px-4 py-3">
                      <PoisonBadge poison={job.poison} reason={job.poisonReason} />
                      {!job.poison && (
                        <span className="text-zinc-600 text-xs">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => setDetailJobId(job.jobId)}
                          className="p-1.5 rounded-lg text-zinc-500 hover:text-white hover:bg-zinc-700 transition-colors"
                          title="View detail"
                        >
                          <Eye size={13} />
                        </button>
                        <button
                          onClick={() => handleQuickReplay(job)}
                          disabled={replayingId === job.jobId}
                          className="p-1.5 rounded-lg text-zinc-500 hover:text-amber-400 hover:bg-amber-500/10 transition-colors disabled:opacity-40"
                          title="Replay job"
                        >
                          {replayingId === job.jobId ? (
                            <Loader2 size={13} className="animate-spin" />
                          ) : (
                            <RotateCcw size={13} />
                          )}
                        </button>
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

      {/* Footer note */}
      <div className="mt-4 flex items-center gap-2 text-xs text-zinc-600">
        <RefreshCw size={12} />
        <span>Replay creates a new job in the original queue. Existing idempotency protections prevent duplicate processing.</span>
      </div>

      {/* Detail modal */}
      {detailJobId && (
        <DlqDetailModal
          jobId={detailJobId}
          onClose={() => setDetailJobId(null)}
          onReplaySuccess={() => load(page)}
        />
      )}
    </div>
  )
}
