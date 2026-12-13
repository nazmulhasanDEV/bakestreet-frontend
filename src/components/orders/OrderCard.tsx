import { useState, type ReactNode } from 'react'
import { CalendarDays, CircleCheck, CircleX, Clock, ImageIcon, ReceiptText, ShoppingBag } from 'lucide-react'
import { ItemProgressActions, OrderActions, ViewOrderButton } from '@/components/orders/OrderActions'
import { FULFILLMENT_LABELS, formatAgo, formatDueDate, formatDueWindow, fulfillmentPlace, isCompleted, itemCount, orderImages } from '@/components/orders/format'
import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/money'
import type { Order, OrdersView } from '@/types/orders'

export function StatusIcon({ order }: { order: Order }) {
  return order.status === 'canceled' ? (
    <CircleX size={16} className="shrink-0 fill-danger text-surface" aria-label="Canceled" role="img" />
  ) : isCompleted(order) ? (
    <CircleCheck size={18} className="shrink-0 fill-success text-surface" aria-label="Completed" role="img" />
  ) : (
    <Clock size={16} className="shrink-0 fill-text-muted text-surface" aria-label="Confirmed" role="img" />
  )
}

/** Pickup's bag without the smile: a counter sale the customer carries out. */
function ToGoBagIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 7h16v14H4zM8 10V6a4 4 0 0 1 8 0v4" />
    </svg>
  )
}

function Line({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <p className="flex items-center gap-2 text-xs tracking-wide text-text-muted uppercase">
      <span className="shrink-0 text-text-faint" aria-hidden>
        {icon}
      </span>
      <span className="flex min-w-0 flex-wrap items-center gap-x-1.5">{children}</span>
    </p>
  )
}

const Dot = () => <span aria-hidden>•</span>

/** Product photos. Without one: a grey picture icon for a product, an empty frame for a keypad amount. */
function Photos({ order, simple }: { order: Order; simple: boolean }) {
  const [broken, setBroken] = useState<string[]>([])
  const images = orderImages(order)
    .filter((src) => !broken.includes(src))
    .slice(0, simple ? 1 : undefined)
  if (images.length === 0) {
    const hasProduct = order.items.some((item) => item.kind !== 'charge')
    return hasProduct ? (
      <div className="flex size-24 shrink-0 items-center justify-center bg-border text-text-faint sm:size-48" aria-hidden>
        <ImageIcon className="size-1/2" strokeWidth={1.5} />
      </div>
    ) : (
      <div className="size-24 shrink-0 border border-border bg-surface sm:size-48" aria-hidden />
    )
  }
  return (
    <div
      className={cn('grid size-24 shrink-0 gap-0.5 overflow-hidden bg-border-subtle sm:size-48', images.length > 1 && 'grid-cols-2', images.length > 2 && 'grid-rows-2')}
      aria-hidden
    >
      {images.map((src, i) => (
        <img
          key={src}
          src={src}
          alt=""
          loading="lazy"
          onError={() => setBroken((b) => [...b, src])}
          className={cn('size-full object-cover', images.length === 3 && i === 0 && 'row-span-2')}
        />
      ))}
    </div>
  )
}

interface OrderCardProps {
  order: Order
  view: OrdersView
  onProgress: () => void
  onPrint: () => void
  /** The Calendar's plainer card: one photo, and a circle for finished items. */
  simple?: boolean
}

export function OrderCard({ order, view, onProgress, onPrint, simple = false }: OrderCardProps) {
  const paid = order.status !== 'canceled' && order.amountPaid >= order.total
  const count = itemCount(order)

  return (
    <article className="rounded bg-surface p-4" aria-label={`Order for ${order.customer.name}`}>
      <div className="flex gap-4">
        <Photos order={order} simple={simple} />
        <div className="min-w-0 flex-1 space-y-2">
          <h3 className="truncate text-base font-semibold text-text">{order.customer.name}</h3>
          <Line icon={<CalendarDays size={16} />}>
            {formatDueDate(order)} <Dot /> {formatDueWindow(order)}
          </Line>
          <Line icon={order.fulfillment === 'to-go' ? <ToGoBagIcon /> : <ShoppingBag size={16} />}>
            {FULFILLMENT_LABELS[order.fulfillment]}
            {order.fulfillment === 'to-go' ? null : (
              <>
                <Dot /> <span className="truncate">{fulfillmentPlace(order).line1}</span>
              </>
            )}
            <StatusIcon order={order} />
          </Line>
          <Line icon={<ReceiptText size={16} />}>
            {formatMoney(order.total)}
            {order.status === 'canceled' ? null : paid ? ' (Paid in-full)' : ` (${formatMoney(order.total - order.amountPaid)} due)`}
            <Dot /> {count} item(s)
          </Line>
          {view === 'recent' ? <Line icon={<Clock size={16} />}>Ordered {formatAgo(order.createdAt)}</Line> : null}
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        {simple ? <ItemProgressActions order={order} onProgress={onProgress} onPrint={onPrint} /> : <OrderActions order={order} onProgress={onProgress} onPrint={onPrint} />}
        <ViewOrderButton order={order} className="ml-auto" />
      </div>
    </article>
  )
}
