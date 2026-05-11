import { cn } from '@/lib/utils'

interface LoadingScreenProps {
  message?: string
  className?: string
}

export function LoadingScreen({ message, className }: LoadingScreenProps) {
  return (
    <div className={cn('flex flex-col items-center justify-center h-full min-h-[200px] gap-4', className)}>
      <div className="relative">
        <div className="w-10 h-10 rounded-full border-2 border-zinc-800" />
        <div className="absolute inset-0 w-10 h-10 rounded-full border-2 border-transparent border-t-primary animate-spin" />
      </div>
      {message && (
        <p className="text-sm text-zinc-500 animate-pulse">{message}</p>
      )}
    </div>
  )
}

export function SkeletonCard() {
  return (
    <div className="rounded-2xl bg-zinc-900 border border-zinc-800 overflow-hidden p-4">
      <div className="flex gap-3">
        <div className="w-12 h-12 rounded-xl skeleton" />
        <div className="flex-1 space-y-2">
          <div className="h-4 rounded-lg skeleton w-3/4" />
          <div className="h-3 rounded-lg skeleton w-1/2" />
        </div>
      </div>
      <div className="mt-4 flex justify-between items-center">
        <div className="h-5 rounded-lg skeleton w-24" />
        <div className="h-9 rounded-xl skeleton w-20" />
      </div>
    </div>
  )
}

export function SkeletonList({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} />
      ))}
    </div>
  )
}
