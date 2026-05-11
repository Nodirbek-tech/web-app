import { useNavigate } from 'react-router-dom'
import { Home } from 'lucide-react'
import { haptic } from '@/lib/telegram'

export function NotFoundPage() {
  const navigate = useNavigate()

  return (
    <div className="flex flex-col items-center justify-center h-full px-6 text-center">
      <div className="text-7xl mb-4 select-none">🌌</div>
      <h1 className="text-[22px] font-bold text-white mb-2">Lost in Space</h1>
      <p className="text-sm text-zinc-500 leading-relaxed mb-8">
        The page you're looking for doesn't exist.
      </p>
      <button
        onClick={() => { haptic.medium(); navigate('/') }}
        className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-primary text-white font-semibold text-sm active:scale-95 transition-transform"
      >
        <Home size={16} />
        Go Home
      </button>
    </div>
  )
}
