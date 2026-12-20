import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useParams } from 'react-router-dom'
import { LoadingBar } from '@/customer/components/ui/LoadingBar'
import { PageProblem } from '@/customer/components/ui/PageProblem'
import { formatPrice, longDate } from '@/customer/lib/shop'
import { usePageTitle } from '@/customer/lib/usePageTitle'
import { storefrontService } from '@/customer/services/storefrontService'
import { bakeryDay } from '@/lib/time'

/** /receipt/{orderId}: the order as a till receipt, between dashed lines. */
export function ReceiptPage() {
  usePageTitle('Receipt')
  const { id = '' } = useParams()
  const query = useQuery({ queryKey: ['storefront', 'orders', id], queryFn: () => storefrontService.order(id) })
  if (query.isPending) return <LoadingBar label="Loading your receipt" />
  if (query.isError) return <PageProblem error={query.error} what="your receipt" onRetry={() => query.refetch()} />
  const { payment: p, fulfillment: f, ...order } = query.data
  return (
    <div className="mx-auto my-12 max-w-[600px] px-4 sm:px-6">
      <article aria-label={`Receipt for order ${order.number}`} className="rounded bg-surface p-4 text-base text-ink">
        <header className="mb-8 text-center">
          <img src="/images/home/logo.webp" alt="" className="mx-auto size-[50px] rounded-[5px]" />
          <h1 className="mb-1.5">The Bakery House</h1>
          <p className="text-sm">{f.street}</p>
          <p className="text-sm">{f.cityLine}</p>
        </header>
        <Part>
          {order.items.map((i) => (
            <Line key={i.id} name={i.quantity > 1 ? `${i.quantity} x ${i.name}` : i.name} value={formatPrice(i.total)} />
          ))}
        </Part>
        <Part>
          <Line name="Subtotal" value={formatPrice(p.subtotal)} />
          {p.discount > 0 ? <Line name="Discount" value={`-${formatPrice(p.discount)}`} /> : null}
          {p.delivery > 0 ? <Line name="Delivery" value={formatPrice(p.delivery)} /> : null}
          {p.tip > 0 ? <Line name="Tip" value={formatPrice(p.tip)} /> : null}
          {p.tax > 0 ? <Line name="Taxes & Fees" value={formatPrice(p.tax)} /> : null}
          <Line name="Total" value={formatPrice(p.total)} />
        </Part>
        {p.due > 0 ? (
          <Part>
            <Line name="Amount Paid" value={formatPrice(p.paid)} />
            <Line name="Balance Due" value={formatPrice(p.due)} />
          </Part>
        ) : null}
        {order.payments.length || order.refunds.length ? (
          <Part>
            <h2 className="mb-3 text-xs leading-6 tracking-[1px] text-muted uppercase">Payments</h2>
            {order.payments.map((x) => (
              <Line key={x.id} name={x.method} note={longDate(bakeryDay(x.at))} value={formatPrice(x.amount)} />
            ))}
            {order.refunds.map((x) => (
              <Line key={x.id} name="Refund" note={longDate(bakeryDay(x.at))} value={`-${formatPrice(x.amount)}`} />
            ))}
          </Part>
        ) : null}
        <footer className="border-t border-dashed border-[#dedede] pt-4 text-center text-sm">
          Order #{order.number} • {longDate(bakeryDay(order.placedAt))}
        </footer>
      </article>
    </div>
  )
}

const Part = ({ children }: { children: ReactNode }) => <section className="space-y-1 border-t border-dashed border-[#dedede] py-4">{children}</section>

function Line({ name, note, value }: { name: string; note?: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <div className="min-w-0 break-words">
        <p>{name}</p>
        {note ? <p className="text-sm text-muted">{note}</p> : null}
      </div>
      <p className="shrink-0 text-right">{value}</p>
    </div>
  )
}
