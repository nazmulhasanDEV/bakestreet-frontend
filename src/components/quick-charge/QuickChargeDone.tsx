import { Link } from 'react-router-dom'
import { CircleCheck, Send } from 'lucide-react'
import { formatMoney } from '@/lib/money'
import { FullScreenLayer } from '@/components/ui/FullScreenLayer'
import type { QuickChargeResponse } from '@/types/quickCharge'

/** Shown after a successful payment or a sent invoice. */
export function QuickChargeDone({
  result,
  onNewSale,
  label = 'Quick Charge complete',
  newLabel = 'New sale',
}: {
  result: QuickChargeResponse
  onNewSale: () => void
  label?: string
  newLabel?: string
}) {
  // Nothing collected on something that costs money = an invoice went out (a $0 order is still a payment).
  const invoice = result.collected === 0 && result.total > 0
  return (
    <FullScreenLayer label={label} className="items-center justify-center overflow-y-auto px-4 py-10">
      <div className="support-panel-in w-full max-w-md rounded bg-surface px-6 py-8 text-center shadow-sm">
        {invoice ? (
          <Send size={48} strokeWidth={1.5} className="mx-auto text-accent" aria-hidden />
        ) : (
          <CircleCheck size={52} className="mx-auto fill-success text-surface" aria-hidden />
        )}
        <h1 className="mt-4 text-2xl font-bold text-text" tabIndex={-1} ref={(el) => el?.focus()}>
          {invoice ? 'Invoice sent' : 'Payment complete'}
        </h1>
        <p className="mt-2 text-3xl text-text tabular">{formatMoney(result.total)}</p>
        <p className="mt-1 text-[15px] text-text-muted">{result.description}</p>
        {result.change > 0 ? (
          <p className="mt-4 rounded bg-success-tint px-4 py-3 text-lg font-semibold text-success">Change due: {formatMoney(result.change)}</p>
        ) : null}
        <p className="mt-4 text-sm text-text-muted">Saved as order #{result.order.number}.</p>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <Link
            to={`/orders/${result.order.id}`}
            className="flex h-11 items-center justify-center rounded border border-border text-sm font-medium tracking-wide text-text uppercase transition-colors duration-150 active:bg-black/5 lg:hover:bg-bg"
          >
            View order
          </Link>
          <button
            type="button"
            onClick={onNewSale}
            className="h-11 rounded bg-accent text-sm font-medium tracking-wide text-white uppercase shadow-sm transition-colors duration-150 active:bg-accent-hover lg:hover:bg-accent-hover"
          >
            {newLabel}
          </button>
        </div>
      </div>
    </FullScreenLayer>
  )
}
