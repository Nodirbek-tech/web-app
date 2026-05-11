import { cn } from '@/lib/utils'
import { haptic } from '@/lib/telegram'
import type { PaymentProvider } from '@/types'

interface Provider {
  id: PaymentProvider
  name: string
  description: string
  logo: string
  available: boolean
}

const PROVIDERS: Provider[] = [
  {
    id: 'PAYME',
    name: 'Payme',
    description: 'Pay via Payme wallet',
    logo: '💳',
    available: true,
  },
  {
    id: 'CLICK',
    name: 'Click',
    description: 'Pay via Click app',
    logo: '⚡',
    available: true,
  },
  {
    id: 'MOCK',
    name: 'Test Pay',
    description: 'Development only',
    logo: '🧪',
    available: import.meta.env.VITE_APP_ENV === 'development',
  },
]

interface PaymentProviderSelectorProps {
  value: PaymentProvider
  onChange: (provider: PaymentProvider) => void
}

export function PaymentProviderSelector({ value, onChange }: PaymentProviderSelectorProps) {
  const available = PROVIDERS.filter((p) => p.available)

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wider px-1">
        Payment Method
      </p>
      <div className="space-y-2">
        {available.map((provider) => {
          const isSelected = value === provider.id
          return (
            <button
              key={provider.id}
              onClick={() => {
                haptic.select()
                onChange(provider.id)
              }}
              className={cn(
                'w-full flex items-center gap-3 p-4 rounded-2xl border transition-all active:scale-[0.98]',
                isSelected
                  ? 'border-primary bg-primary/10'
                  : 'border-zinc-800 bg-zinc-900',
              )}
            >
              <span className="text-2xl leading-none">{provider.logo}</span>
              <div className="flex-1 text-left">
                <p className="text-[14px] font-semibold text-white">{provider.name}</p>
                <p className="text-xs text-zinc-500">{provider.description}</p>
              </div>
              <div
                className={cn(
                  'w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0',
                  isSelected ? 'border-primary bg-primary' : 'border-zinc-600',
                )}
              >
                {isSelected && (
                  <div className="w-2 h-2 rounded-full bg-white" />
                )}
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
