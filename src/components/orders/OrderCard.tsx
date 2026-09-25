import type { ReactNode } from 'react'
import { CalendarDays, CircleX, Clock, ReceiptText, ShoppingBag } from 'lucide-react'
import { OrderActions, ViewOrderButton } from '@/components/orders/OrderActions'
import { formatAgo, formatDueDate, formatDueWindow, fulfillmentPlace, itemCount, orderImages } from '@/components/orders/format'
import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/money'
import type { Order, OrdersView } from '@/types/orders'

export function StatusIcon({ order }: { order: Order }) {
  return order.status === 'canceled' ? (
    <CircleX size={16} className="shrink-0 fill-danger text-surface" aria-label="Canceled" role="img" />
  ) : (
    <Clock size={16} className="shrink-0 fill-text-muted text-surface" aria-label="Confirmed" role="img" />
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

function Photos({ order }: { order: Order }) {
  const images = orderImages(order)
  if (images.length === 0) {
    return <div className="size-24 shrink-0 border border-border bg-surface sm:size-48" aria-hidden />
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
}

export function OrderCard({ order, view, onProgress, onPrint }: OrderCardProps) {
  const paid = order.status !== 'canceled' && order.amountPaid >= order.total
  const count = itemCount(order)

  return (
    <article className="rounded bg-surface p-4" aria-label={`Order for ${order.customer.name}`}>
      <div className="flex gap-4">
        <Photos order={order} />
        <div className="min-w-0 flex-1 space-y-2">
          <h3 className="truncate text-base font-semibold text-text">{order.customer.name}</h3>
          <Line icon={<CalendarDays size={16} />}>
            {formatDueDate(order)} <Dot /> {formatDueWindow(order)}
          </Line>
          <Line icon={<ShoppingBag size={16} />}>
            {order.fulfillment} <Dot /> <span className="truncate">{fulfillmentPlace(order).line1}</span> <StatusIcon order={order} />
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
        <OrderActions order={order} onProgress={onProgress} onPrint={onPrint} />
        <ViewOrderButton order={order} />
      </div>
    </article>
  )
}
