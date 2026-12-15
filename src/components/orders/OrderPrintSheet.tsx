import { Fragment } from 'react'
import { createPortal } from 'react-dom'
import { CircleAlert, ImageIcon } from 'lucide-react'
import { formatDueWindow, initials } from '@/components/orders/format'
import { useCurrentUser } from '@/components/support/useSupport'
import { APP_NAME } from '@/lib/nav'
import type { Order, OrderItem, PrintLayout } from '@/types/orders'
import { atBakery } from '@/lib/time'

const dayFormatter = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' })

function titleCaseWindow(order: Order) {
  return formatDueWindow(order).replace(/AM|PM|NOON/g, (m) => (m === 'NOON' ? 'Noon' : m.toLowerCase()))
}

function PageHeader({ order, staff }: { order: Order; staff: string }) {
  return (
    <header className="flex items-start gap-6 border-b border-border pb-2 text-[11px] leading-4">
      <div className="w-36">
        <p className="font-semibold">{order.customer.name}</p>
        <p>{order.customer.phone}</p>
      </div>
      <div className="w-36">
        <p className="font-semibold">{dayFormatter.format(atBakery(order.dueStart))}</p>
        <p>{titleCaseWindow(order)}</p>
      </div>
      <div className="flex-1">
        <p className="font-semibold capitalize">{order.fulfillment}</p>
        {order.fulfillment === 'delivery' && order.delivery ? (
          <>
            <p>{order.delivery.address}</p>
            {order.delivery.unit ? <p>{order.delivery.unit}</p> : null}
            {order.delivery.instructions ? <p className="italic">{order.delivery.instructions}</p> : null}
          </>
        ) : (
          <>
            <p>{order.store.name}</p>
            <p>{order.store.city}</p>
          </>
        )}
      </div>
      <div className="flex flex-col items-end gap-1">
        <span className="flex items-center gap-1 text-[13px] font-bold text-accent">
          <img src="/cake-icon.png" alt="" className="size-4" />
          {APP_NAME}
        </span>
        {staff ? (
          <span className="flex size-6 items-center justify-center rounded-full bg-text text-[10px] font-medium text-white">{staff}</span>
        ) : null}
      </div>
    </header>
  )
}

function ItemRow({ item }: { item: OrderItem }) {
  return (
    <tr className="align-top">
      <td className="py-2 pr-4">
        <span className="inline-flex size-5 items-center justify-center border border-text-faint text-[11px]">{item.quantity}</span>
      </td>
      <td className="py-2 pr-4 text-[11px] leading-[18px]">
        <p className="text-xs font-semibold">{item.name}</p>
        {item.options.map((o) => (
          <Fragment key={o.label}>
            <span className="text-text-muted">[{o.label}]</span>: {o.value} •{' '}
            {o.label === 'NOTES' || o.label === 'INSCRIPTION' || o.label === 'DECORATION' ? <br /> : null}
          </Fragment>
        ))}
      </td>
      <td className="w-20 py-2">
        {item.imageUrl ? (
          <img src={item.imageUrl} alt="" className="size-20 object-cover" />
        ) : (
          <span className="flex size-20 items-center justify-center bg-border-subtle text-text-faint">
            <ImageIcon size={28} />
          </span>
        )}
      </td>
    </tr>
  )
}

function Page({ order, items, staff, last }: { order: Order; items: OrderItem[]; staff: string; last: boolean }) {
  const balanceDue = order.amountPaid < order.total
  return (
    <section className="flex min-h-[9.6in] flex-col" style={{ breakAfter: last ? 'auto' : 'page' }}>
      <PageHeader order={order} staff={staff} />
      <p className="my-3 flex items-center gap-2 bg-danger-tint px-4 py-2 text-[10px] text-danger">
        <CircleAlert size={13} />
        {balanceDue
          ? 'Verify order details and collect the balance payment before pick up / delivery.'
          : 'Verify order details and collect any balance payment before pick up / delivery.'}
      </p>
      <table className="w-full">
        <thead>
          <tr className="text-left text-[9px] tracking-wider text-text-muted uppercase">
            <th className="w-10 pb-1 font-normal">Qty</th>
            <th className="pb-1 font-normal">Item</th>
            <th className="w-20" />
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <ItemRow key={item.id} item={item} />
          ))}
        </tbody>
      </table>
      <footer className="mt-auto border-t border-border pt-2 text-center text-[9px] tracking-wider text-text-muted uppercase">
        {order.customer.name} • {dayFormatter.format(atBakery(order.dueStart))} [{formatDueWindow(order)}] • {order.fulfillment}
      </footer>
    </section>
  )
}

/**
 * The letter-size print layout. Rendered into #print-root, which only shows when printing.
 * Compact puts every item on one page; Expanded gives each item its own page.
 */
export function OrderPrintSheet({ order, layout }: { order: Order; layout: PrintLayout }) {
  const { data: user } = useCurrentUser()
  const staff = user ? initials(user.name) : ''
  const pages = layout === 'compact' ? [order.items] : order.items.map((i) => [i])

  return createPortal(
    <div id="print-root" className="bg-surface font-sans text-text">
      {pages.map((items, i) => (
        <Page key={i} order={order} items={items} staff={staff} last={i === pages.length - 1} />
      ))}
    </div>,
    document.body,
  )
}
