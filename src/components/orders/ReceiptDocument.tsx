import type { ReactNode } from 'react'
import { FULFILLMENT_LABELS, formatDueWindow } from '@/components/orders/format'
import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/money'
import type { Order, OrderItem, StorePolicy } from '@/types/orders'
import { atBakery } from '@/lib/time'

const placedFormatter = new Intl.DateTimeFormat('en-US', { month: 'numeric', day: 'numeric', year: '2-digit' })
const placedTime = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' })
const pickupFormatter = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })

/** "INSCRIPTION-COLOR" → "Inscription color" */
function optionLabel(label: string): string {
  const words = label.replace(/-/g, ' ').toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

function ItemLines({ item }: { item: OrderItem }) {
  const size = item.options.find((o) => o.label === 'SIZE')
  const flavor = item.options.find((o) => o.label === 'FLAVOR')
  const rest = item.options.filter((o) => o !== size && o !== flavor)
  return (
    <>
      {size ? <p>{size.value}</p> : null}
      {flavor ? <p>Flavor: {flavor.value}</p> : null}
      {rest.length > 0 ? <p>{rest.map((o) => `${optionLabel(o.label)}: ${o.value} • `).join('')}</p> : null}
    </>
  )
}

function Row({ label, amount, bold, children }: { label: string; amount: string; bold?: boolean; children?: ReactNode }) {
  return (
    <div className="border-b border-dashed border-border py-4">
      <div className="flex items-start justify-between gap-4">
        <p className={cn('text-[15px]', bold && 'font-semibold uppercase')}>{label}</p>
        <p className="text-sm tabular">{amount}</p>
      </div>
      {children}
    </div>
  )
}

interface ReceiptDocumentProps {
  order: Order
  businessName: string
  policy: StorePolicy | undefined
}

/** The customer receipt, shown in the preview dialog and printed as-is. */
export function ReceiptDocument({ order, businessName, policy }: ReceiptDocumentProps) {
  const paid = order.payments.reduce((s, p) => s + p.amount, 0)
  const totalDue = order.total + order.tip
  const placed = atBakery(order.createdAt)

  return (
    <article className="text-text" aria-label={`Receipt for ${order.customer.name}`}>
      <header className="flex flex-col items-center gap-2 pb-6">
        <img src="/cake-icon.png" alt="" className="size-14 rounded-full" />
        <p className="text-lg">{businessName}</p>
      </header>

      <div className="flex items-baseline justify-between gap-4 border-b border-dashed border-border pb-1.5 text-xs">
        <p className="tracking-widest uppercase">
          {[order.customer.name, order.customer.phone].filter(Boolean).join(' • ')}
        </p>
        <p className="shrink-0 text-text-muted">
          {placedFormatter.format(placed)} {placedTime.format(placed).toLowerCase()}
        </p>
      </div>

      <ul className="space-y-4 border-b border-dashed border-border py-4">
        {order.items.map((item) => (
          <li key={item.id} className="flex gap-4" style={{ breakInside: 'avoid' }}>
            {item.imageUrl ? (
              <img src={item.imageUrl} alt="" className="size-8 shrink-0 object-cover" />
            ) : (
              <span className="size-8 shrink-0" aria-hidden />
            )}
            <div className="min-w-0 flex-1 space-y-1 text-[15px] leading-6">
              <p>
                {item.quantity} x {item.name}
              </p>
              <ItemLines item={item} />
            </div>
            <p className="shrink-0 text-sm tabular">{formatMoney(item.quantity * item.unitPrice)}</p>
          </li>
        ))}
      </ul>

      <Row label={order.fulfillment === 'pickup' ? 'Store Pickup' : FULFILLMENT_LABELS[order.fulfillment]} amount={formatMoney(order.delivery?.fee ?? 0)}>
        <p className="mt-2 text-sm leading-6">
          {pickupFormatter.format(atBakery(order.dueStart))} • {formatDueWindow(order).toLowerCase()}
        </p>
        <p className="text-sm leading-6">
          {order.fulfillment === 'delivery' && order.delivery
            ? [order.delivery.address, order.delivery.unit].filter(Boolean).join(', ')
            : `${order.store.name}, ${order.store.city} ${order.store.zip}`}
        </p>
      </Row>
      {order.discount ? <Row label="Discount" amount={`(${formatMoney(order.discount)})`} /> : null}
      {order.tax > 0 ? <Row label="Sales tax" amount={formatMoney(order.tax)} /> : null}
      <Row label="Tip" amount={formatMoney(order.tip)} />
      <Row label="Total amount due" amount={formatMoney(totalDue)} bold />
      <div className="space-y-4 border-b border-dashed border-border py-4">
        <div className="flex justify-between gap-4">
          <p className="text-[15px]">Paid</p>
          <p className="text-sm tabular">({formatMoney(paid)})</p>
        </div>
        <div className="flex justify-between gap-4">
          <p className="text-[15px]">Balance Due</p>
          <p className="text-sm tabular">{formatMoney(Math.max(0, totalDue - paid))}</p>
        </div>
      </div>

      {policy ? (
        <div className="space-y-4 pt-12 text-[15px] leading-6">
          {policy.sections.map((section) => (
            <section key={section.title} className="space-y-4" style={{ breakInside: 'avoid' }}>
              <h3 className="font-semibold">{section.title}</h3>
              <p>{section.body}</p>
            </section>
          ))}
        </div>
      ) : null}
    </article>
  )
}
