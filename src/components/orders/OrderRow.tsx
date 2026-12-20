import { OrderActions, ViewOrderButton } from '@/components/orders/OrderActions'
import { StatusIcon } from '@/components/orders/OrderCard'
import { FULFILLMENT_LABELS, formatAgo, formatDueDate, formatDueWindow, fulfillmentPlace, itemCount } from '@/components/orders/format'
import { formatMoney } from '@/lib/money'
import type { Order, OrdersView } from '@/types/orders'

interface OrderRowProps {
  order: Order
  view: OrdersView
  onProgress: () => void
  onPrint: () => void
}

/** List layout: a table row on md+, a compact stacked row on phones. */
export function OrderRow({ order, view, onProgress, onPrint }: OrderRowProps) {
  return (
    <tr className="block border-b border-border-subtle px-4 py-3 last:border-0 md:table-row md:p-0">
      <td className="block md:table-cell md:py-3 md:pl-4">
        <p className="font-medium text-text">{order.customer.name}</p>
        <p className="text-xs text-text-muted">#{order.number}</p>
      </td>
      <td className="block text-xs tracking-wide text-text-muted uppercase md:table-cell md:py-3">
        <span className="whitespace-nowrap">{formatDueDate(order)}</span>
        <span className="md:hidden"> • </span>
        <span className="whitespace-nowrap md:block">{formatDueWindow(order)}</span>
      </td>
      <td className="hidden text-sm text-text-muted lg:table-cell lg:py-3">
        <span className="flex items-center gap-1.5">
          {FULFILLMENT_LABELS[order.fulfillment]}
          {order.fulfillment === 'to-go' ? null : ` · ${fulfillmentPlace(order).line1}`} <StatusIcon order={order} />
        </span>
      </td>
      <td className="inline-block pr-3 text-sm font-medium text-text tabular md:table-cell md:py-3 md:text-right">
        {formatMoney(order.total)}
      </td>
      <td className="inline-block text-sm text-text-muted md:table-cell md:py-3 md:pr-6 md:text-right">{itemCount(order)} item(s)</td>
      {view === 'recent' ? (
        <td className="hidden text-sm text-text-muted xl:table-cell xl:py-3 xl:pr-6">{formatAgo(order.createdAt)}</td>
      ) : null}
      <td className="mt-1 flex items-center justify-between gap-2 md:table-cell md:py-2 md:pr-4">
        <div className="flex items-center justify-end gap-2">
          <OrderActions order={order} onProgress={onProgress} onPrint={onPrint} />
          <ViewOrderButton order={order} className="md:px-3" />
        </div>
      </td>
    </tr>
  )
}
