import { useState } from 'react'
import { ChevronDown, ChevronRight, Copy, Check } from 'lucide-react'
import { cn } from '@/lib/utils'

interface AdminJsonViewerProps {
  data: unknown
  title?: string
  defaultExpanded?: boolean
  className?: string
}

export function AdminJsonViewer({ data, title, defaultExpanded = false, className }: AdminJsonViewerProps) {
  const [expanded, setExpanded] = useState(defaultExpanded)
  const [copied, setCopied] = useState(false)

  const json = JSON.stringify(data, null, 2)

  const handleCopy = async () => {
    await navigator.clipboard.writeText(json)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div className={cn('rounded-xl border border-zinc-800 overflow-hidden', className)}>
      <div
        className="flex items-center justify-between px-4 py-2.5 bg-zinc-900 cursor-pointer hover:bg-zinc-800 transition-colors"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center gap-2">
          {expanded ? (
            <ChevronDown size={14} className="text-zinc-500" />
          ) : (
            <ChevronRight size={14} className="text-zinc-500" />
          )}
          <span className="text-xs font-mono font-medium text-zinc-400">
            {title ?? 'Raw JSON'}
          </span>
        </div>
        {expanded && (
          <button
            onClick={(e) => { e.stopPropagation(); handleCopy() }}
            className="flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
          >
            {copied ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        )}
      </div>
      {expanded && (
        <pre className="p-4 text-xs font-mono text-zinc-300 bg-zinc-950 overflow-x-auto leading-relaxed whitespace-pre-wrap break-all">
          {json}
        </pre>
      )}
    </div>
  )
}
