import { Link, useParams } from 'react-router-dom'
import * as Tooltip from '@radix-ui/react-tooltip'
import { Banknote, ChevronLeft, CreditCard, Undo2, Wallet } from 'lucide-react'
import { useOrder } from '@/components/orders/useOrders'
import { Button } from '@/components/ui/Button'
import { Tip } from '@/components/ui/DetailSection'
import { Skeleton } from '@/components/ui/Skeleton'
import { formatMoney } from '@/lib/money'
import { ApiError } from '@/services/http'
import { REFUND_REASON_NAMES, REFUND_REASONS, type Order, type PaymentMethod } from '@/types/orders'
import { initials } from '@/lib/initials'
import { atBakery } from '@/lib/time'

const day = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
const time = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' })

const METHODS: Record<PaymentMethod, { label: string; icon: typeof Banknote }> = {
  cash: { label: 'Cash', icon: Banknote },
  card: { label: 'Card', icon: CreditCard },
  other: { label: 'Other', icon: Wallet },
}


/** A payment or a refund, as one row. */
interface Entry {
  id: string
  at: string
  /** Negative for a refund. */
  amount: number
  label: string
  detail?: string
  icon: typeof Banknote
  by: string
}

/** Payments and refunds together, newest first. */
function entries(order: Order): Entry[] {
  return [
    ...order.payments.map((p) => ({ id: p.id, at: p.paidAt, amount: p.amount, ...METHODS[p.method], by: p.takenBy })),
    ...(order.refunds ?? []).map((r) => ({
      id: r.id,
      at: r.refundedAt,
      amount: -r.amount,
      label: 'Refund',
      detail: [REFUND_REASONS.find((x) => x.value === r.reason)?.label ?? REFUND_REASON_NAMES[r.reason], r.note].filter(Boolean).join(' · '),
      icon: Undo2,
      by: r.refundedBy,
    })),
  ].sort((a, b) => b.at.localeCompare(a.at))
}

function TransactionRow({ entry }: { entry: Entry }) {
  const { label, icon: Icon } = entry
  const at = atBakery(entry.at)
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 rounded border border-border-subtle bg-surface px-4 py-4 sm:grid-cols-[8rem_6rem_minmax(0,1fr)_auto] sm:gap-x-6">
      <p className="text-xs tracking-wider text-text uppercase">
        <time dateTime={entry.at}>
          <span className="block">{day.format(at)}</span>
          <span className="mt-1.5 block">{time.format(at)}</span>
        </time>
      </p>
      <p className="text-[15px] font-semibold text-text tabular">{entry.amount < 0 ? `−${formatMoney(-entry.amount)}` : formatMoney(entry.amount)}</p>
      <p className="col-span-2 col-start-1 row-start-2 flex items-center gap-2 text-[15px] text-text sm:col-span-1 sm:col-start-auto sm:row-start-auto">
        <Icon size={18} className="shrink-0 text-text-muted" aria-hidden />
        <span className="min-w-0">
          {label}
          {entry.detail ? <span className="block text-xs text-text-muted">{entry.detail}</span> : null}
        </span>
      </p>
      <Tip label={`${entry.amount < 0 ? 'Refunded' : 'Taken'} by ${entry.by}`}>
        <span
          tabIndex={0}
          aria-label={`${entry.amount < 0 ? 'Refunded' : 'Taken'} by ${entry.by}`}
          className="col-start-3 row-span-2 row-start-1 flex size-9 items-center justify-center rounded-full bg-text text-sm text-white outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:col-start-auto sm:row-span-1 sm:row-start-auto"
        >
          {initials(entry.by)}
        </span>
      </Tip>
    </li>
  )
}

/** Orders → an order → Transactions (the receipt icon by Payment Details): every payment on the order. */
export function OrderTransactions() {
  const { id = '' } = useParams()
  const { data, isPending, error, refetch, isRefetching } = useOrder(id)
  const rows = data ? entries(data.order) : []

  return (
    <Tooltip.Provider delayDuration={300}>
      <div className="w-full">
        <Link
          to={`/orders/${encodeURIComponent(id)}`}
          className="-ml-2 mb-2 inline-flex min-h-11 items-center gap-1 rounded pr-3 text-sm text-text-muted transition-colors duration-150 active:bg-black/5 lg:hidden"
        >
          <ChevronLeft size={18} /> Order
        </Link>
        <header>
          <h1 className="text-[clamp(1.375rem,1.2rem+0.8vw,1.75rem)] leading-tight font-bold text-text">Transactions</h1>
          <p className="mt-1 text-[15px] text-text-muted">Payment activity for this order</p>
        </header>

        <div className="mt-6">
          {isPending ? (
            <div className="space-y-3" aria-busy="true" aria-label="Loading transactions">
              <Skeleton className="h-20 w-full rounded" />
              <Skeleton className="h-20 w-full rounded" />
            </div>
          ) : !data ? (
            <div role="alert" className="flex flex-col items-center rounded bg-surface px-6 py-12 text-center">
              <p className="text-base font-medium text-text">
                {error instanceof ApiError && error.status === 404 ? 'Order not found' : "Couldn't load the transactions"}
              </p>
              {error instanceof ApiError && error.status === 404 ? null : (
                <Button variant="secondary" className="mt-4" onClick={() => refetch()} disabled={isRefetching}>
                  Try again
                </Button>
              )}
            </div>
          ) : rows.length === 0 ? (
            <p className="rounded border border-border-subtle bg-surface px-4 py-8 text-center text-[15px] text-text-muted">No payments on this order yet.</p>
          ) : (
            <ul className="space-y-3" aria-label="Transactions">
              {rows.map((p) => (
                <TransactionRow key={p.id} entry={p} />
              ))}
            </ul>
          )}
        </div>

        <Link
          to={`/orders/${encodeURIComponent(id)}`}
          className="mt-7 flex h-11 w-full items-center justify-center rounded border border-border text-sm font-medium tracking-wide text-text-muted uppercase transition-colors duration-150 active:bg-black/10 lg:hover:bg-black/5 lg:hover:text-text"
        >
          View order
        </Link>
      </div>
    </Tooltip.Provider>
  )
}
