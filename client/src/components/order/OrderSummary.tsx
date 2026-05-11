import { PriceDisplay } from '@/components/shared/PriceDisplay'
import { formatDateTime } from '@/lib/utils'
import type { OrderDetails } from '@/types'

interface OrderSummaryProps {
  order: OrderDetails
}

export function OrderSummary({ order }: OrderSummaryProps) {
  return (
    <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-3">
      <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">Summary</p>

      <div className="space-y-2.5">
        <SummaryRow label="Order" value={order.orderNumber} mono />
        <SummaryRow label="Product" value={order.productName} />
        <SummaryRow label="Quantity" value={`× ${order.quantity}`} />
        <div className="h-px bg-zinc-800" />
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-white">Total</span>
          <PriceDisplay amountUzs={order.totalAmountUzs} size="md" />
        </div>
        <div className="h-px bg-zinc-800" />
        <SummaryRow label="Created" value={formatDateTime(order.createdAt)} />
        <SummaryRow label="Updated" value={formatDateTime(order.updatedAt)} />
      </div>
    </div>
  )
}

function SummaryRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-sm text-zinc-500 flex-shrink-0">{label}</span>
      <span className={`text-sm text-zinc-300 text-right truncate ${mono ? 'font-mono text-xs' : 'font-medium'}`}>
        {value}
      </span>
    </div>
  )
}
