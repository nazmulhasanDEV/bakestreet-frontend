import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { Chat } from '@/customer/components/order/Chat'
import { OrderedItems } from '@/customer/components/order/OrderedItems'
import { LoadingBar } from '@/customer/components/ui/LoadingBar'
import { Notice } from '@/customer/components/ui/Notice'
import { PageProblem } from '@/customer/components/ui/PageProblem'
import { slotLabel } from '@/customer/lib/checkout'
import { formatPrice, longDate, shortDate } from '@/customer/lib/shop'
import { usePageTitle } from '@/customer/lib/usePageTitle'
import { storefrontService } from '@/customer/services/storefrontService'
import type { CustomerOrder } from '@/customer/types/storefront'
import { cn } from '@/lib/cn'
import { bakeryClock, bakeryDay } from '@/lib/time'

const CAPS = 'text-xs leading-6 tracking-[1px] uppercase'

/** /order/{id}: an order after it's placed, for whoever has its address (the confirmation's link). */
export function OrderPage() {
  usePageTitle('Order Details')
  const { id = '' } = useParams()
  const query = useQuery({ queryKey: ['storefront', 'orders', id], queryFn: () => storefrontService.order(id) })
  if (query.isPending) return <LoadingBar label="Loading your order" />
  if (query.isError) return <PageProblem error={query.error} what="your order" onRetry={() => query.refetch()} />
  const order = query.data
  return (
    <div className="mx-auto max-w-[900px] px-4 pt-10 pb-40 sm:px-6">
      <h1 className="mb-[11px] text-[28px] leading-[1.167] font-bold tracking-[-0.5px] break-words text-ink sm:text-[32px]">
        Order for {order.name} | {longDate(order.fulfillment.date)}
      </h1>
      {order.status === 'completed' ? (
        <Notice tone="success" title="Your Order has been Completed" className="my-4">
          We look forward to serving you again
        </Notice>
      ) : order.status === 'canceled' ? (
        <Notice tone="error" title="This Order has been Canceled" className="my-4">
          We look forward to serving you again
        </Notice>
      ) : null}

      <Block label="Order Details" className="pt-4">
        <OrderedItems items={order.items} />
      </Block>
      <Block label="Fulfillment" className="my-12">
        <Fulfillment order={order} />
      </Block>
      <Block label="Payment Details" className="my-12">
        <Payment order={order} />
      </Block>

      <p className="text-base text-muted">
        This order was confirmed at {longDate(bakeryDay(order.placedAt))} {bakeryClock(order.placedAt).toLowerCase()}. For help with this order, please send a message or call the store for assistance. For cancellations &amp; refunds, please refer to the{' '}
        <Link to="/store-policy" className="text-brand underline">
          Store Policies
        </Link>
        .
      </p>
      {order.canMessage ? <Chat about="orders" id={order.id} /> : null}
    </div>
  )
}

function Block({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <section aria-label={label} className={className}>
      <h2 className={cn(CAPS, 'text-muted')}>{label}</h2>
      {children}
    </section>
  )
}

function Fulfillment({ order }: { order: CustomerOrder }) {
  const f = order.fulfillment
  const delivery = f.type === 'delivery'
  const word = delivery ? 'Delivery' : 'Pickup'
  return (
    <dl className="grid gap-x-4 rounded bg-surface p-4 sm:grid-cols-2 sm:gap-y-5 [&>dd]:mb-4 sm:[&>dd]:mb-0">
      <dt className={cn(CAPS, 'text-muted')}>{word} address</dt>
      <dd className="text-base break-words text-ink">
        {delivery ? (
          (f.address ?? 'Please ask us')
        ) : (
          <>
            <p className="mb-1.5">{f.street}</p>
            <p>{f.cityLine}</p>
            <a
              href={`https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${encodeURIComponent(`${f.street}, ${f.cityLine}`)}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center text-sm text-brand underline"
            >
              GET DIRECTIONS
            </a>
          </>
        )}
      </dd>
      <dt className={cn(CAPS, 'text-muted')}>{word} date &amp; time</dt>
      <dd className="text-base text-ink">
        {longDate(f.date)} [{slotLabel(f.time)}]
      </dd>
      {delivery && !f.instructions ? null : (
        <>
          <dt className={cn(CAPS, 'text-muted')}>{word} instructions</dt>
          <dd className="text-base break-words text-ink">
            {delivery ? (
              f.instructions
            ) : (
              <>
                <p>
                  {order.pickupCode ? `Pickup Code: ${order.pickupCode} • ` : ''}Name: {order.name}
                </p>
                <p className="text-sm text-muted">When you arrive for pickup, please share the following information with the store clerk.</p>
              </>
            )}
          </dd>
        </>
      )}
    </dl>
  )
}

function Payment({ order }: { order: CustomerOrder }) {
  const p = order.payment
  return (
    <div className="rounded bg-surface px-4 py-6">
      <dl>
        <Row label="Subtotal" value={formatPrice(p.subtotal)} />
        {p.discount > 0 ? <Row label="Discount" value={`-${formatPrice(p.discount)}`} tone="text-danger" /> : null}
        {p.delivery > 0 ? <Row label="Delivery" value={formatPrice(p.delivery)} /> : null}
        <Row label="Tip" value={formatPrice(p.tip)} />
        {p.tax > 0 ? <Row label="Taxes & Fees" value={formatPrice(p.tax)} /> : null}
        <Row label="Total" value={formatPrice(p.total)} tone="text-ink" />
        {p.due > 0 ? (
          <>
            <div className="mt-2 mb-4 border-t border-black/12" />
            <Row label="Amount Paid" value={`(${formatPrice(p.paid)})`} />
            <Row
              label={`Balance Due ${shortDate(p.dueDate)}`}
              tone="text-ink"
              value={
                <>
                  <Link to={`/order/${encodeURIComponent(order.id)}/balance-payment`} className="relative mr-2.5 text-brand underline after:absolute after:-inset-2.5">
                    Pay Now
                  </Link>
                  {formatPrice(p.due)}
                </>
              }
            />
          </>
        ) : null}
        {p.refunded > 0 ? (
          <>
            <div className="my-4 border-t border-black/12" />
            <Row label="Refund" value={formatPrice(p.refunded)} tone="text-danger" labelTone="text-danger" />
          </>
        ) : null}
      </dl>
    </div>
  )
}

function Row({ label, value, tone = 'text-muted', labelTone = 'text-muted' }: { label: string; value: ReactNode; tone?: string; labelTone?: string }) {
  return (
    <div className={cn('flex min-h-8 items-center justify-between gap-4', CAPS)}>
      <dt className={labelTone}>{label}</dt>
      <dd className={cn('text-right', tone)}>{value}</dd>
    </div>
  )
}
