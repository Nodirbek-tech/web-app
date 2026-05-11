import { Share2, Copy, Check } from 'lucide-react'
import { useState } from 'react'
import { haptic, tg } from '@/lib/telegram'
import { toast } from 'sonner'

interface InviteShareButtonProps {
  referralLink: string
  referralCode: string
}

export function InviteShareButton({ referralLink, referralCode }: InviteShareButtonProps) {
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    haptic.medium()
    navigator.clipboard.writeText(referralLink).then(() => {
      setCopied(true)
      toast.success('Referral link copied!')
      setTimeout(() => setCopied(false), 2000)
    }).catch(() => {
      toast.error('Failed to copy')
    })
  }

  const handleShare = () => {
    haptic.medium()
    const text = `Join me on StarPay and get Telegram Stars fast! Use my referral link: ${referralLink}`
    tg.openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(referralLink)}&text=${encodeURIComponent(text)}`)
  }

  return (
    <div className="space-y-3">
      {/* Code display */}
      <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-zinc-800 border border-zinc-700">
        <div className="flex-1 min-w-0">
          <p className="text-[10px] text-zinc-500 uppercase tracking-wider mb-0.5">Your code</p>
          <p className="text-base font-mono font-bold text-primary tracking-widest">{referralCode}</p>
        </div>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-700 text-zinc-300 hover:bg-zinc-600 active:scale-95 transition-all text-xs font-medium"
        >
          {copied ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>

      {/* Share buttons */}
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={handleCopy}
          className="flex items-center justify-center gap-2 py-3 rounded-2xl bg-zinc-800 border border-zinc-700 text-sm font-medium text-zinc-300 hover:bg-zinc-700 active:scale-[0.98] transition-all"
        >
          <Copy size={15} />
          Copy Link
        </button>
        <button
          onClick={handleShare}
          className="flex items-center justify-center gap-2 py-3 rounded-2xl bg-primary/20 border border-primary/30 text-sm font-medium text-primary hover:bg-primary/30 active:scale-[0.98] transition-all"
        >
          <Share2 size={15} />
          Share
        </button>
      </div>
    </div>
  )
}
