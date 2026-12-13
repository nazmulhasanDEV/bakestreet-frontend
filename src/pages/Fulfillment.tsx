import { useEffect, useMemo } from 'react'
import * as Tooltip from '@radix-ui/react-tooltip'
import { Eye, Loader2, Printer, ShoppingBag, Truck } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { PageFooter } from '@/components/layout/PageFooter'
import { FulfillmentPrintPreview } from '@/components/orders/FulfillmentPrintPreview'
import { DateRangeForm, FilterChips } from '@/components/orders/OrderControls'
import { NothingFound } from '@/components/orders/OrderResults'
import { formatDueDay, formatDueWindow, fulfillmentPlace } from '@/components/orders/format'
import { useOrdersList } from '@/components/orders/useOrders'
import { Button } from '@/components/ui/Button'
import { iconButton, Tip } from '@/components/ui/DetailSection'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'
import { dayKeyOf, validDay } from '@/lib/time'
import { useOverlayParam } from '@/lib/useOverlayParam'
import { useUpdateParams } from '@/lib/useUpdateParams'
import { ApiError } from '@/services/http'
import type { Fulfillment as FulfillmentType, Order, OrderFilters } from '@/types/orders'

/**
 * Planner → Fulfillment: every order to hand over between two dates (today at first), in time order, to view or print.
 * Canceled orders and to-go sales are left out. Dates and filters live in the address (?from=…&to=…&fulfillment=…&store=…).
 */
export function Fulfillment() {
  const [params] = useSearchParams()
  const today = dayKeyOf(new Date())
  const from = validDay(params.get('from')) ?? today
  const to = validDay(params.get('to')) ?? from
  const fulfillmentParam = params.get('fulfillment') ?? ''
  const storeParam = params.get('store') ?? ''
  const filters: OrderFilters = useMemo(
    () => ({
      type: [],
      fulfillment: fulfillmentParam.split(',').filter((v): v is FulfillmentType => v === 'pickup' || v === 'delivery'),
      store: storeParam.split(',').filter(Boolean),
      status: ['confirmed'],
    }),
    [fulfillmentParam, storeParam],
  )
  // Only what still has to be handed over: to-go sales left with the customer.
  const fulfillment: FulfillmentType[] = filters.fulfillment.length > 0 ? filters.fulfillment : ['pickup', 'delivery']
  const query = useOrdersList({ view: 'range', from, to, limit: 50, ...filters, fulfillment })
  const { data, isPending, isError, error, refetch, isRefetching, hasNextPage, fetchNextPage, isFetching, isFetchingNextPage, isFetchNextPageError, isPlaceholderData } = query

  // The list is one long page: keep loading until every order is in. After a failed page, "Load more" tries again.
  const loadRest = hasNextPage && !isFetching && !isPlaceholderData && !isFetchNextPageError
  useEffect(() => {
    if (loadRest) void fetchNextPage()
  }, [loadRest, fetchNextPage])

  const update = useUpdateParams()

  const orders = data?.pages.flatMap((p) => p.items) ?? []
  const total = data?.pages[0]?.total ?? 0
  const allLoaded = Boolean(data) && !isPlaceholderData && !hasNextPage
  const badDates = error instanceof ApiError && error.status === 400

  const preview = useOverlayParam('print')
  const previewOpen = preview.value === '1' && allLoaded && orders.length > 0
  // Always with its dates: a link to today's list must still show that day tomorrow.
  const openPreview = () => preview.open('1', { from, to })

  return (
    <Tooltip.Provider delayDuration={300}>
      <div className="w-full">
        <h1 className="text-[clamp(1.75rem,1.5rem+0.8vw,2.125rem)] leading-tight font-bold text-text">Fulfillment Plan</h1>
        <p className="mt-2 text-base text-text-muted lg:text-[17px]">
          Filter orders by fulfillment type (pickup, delivery), store location &amp; delivery provider
        </p>

        <div className="mt-5 space-y-4">
          <DateRangeForm key={`${from}-${to}`} from={from} to={to} onSearch={(f, t) => update({ from: f, to: t })} centered />
          <FilterChips filters={filters} keys={['fulfillment', 'store']} onChange={(key, values) => update({ [key]: values.join(',') })} />
        </div>

        <div className="mt-10">
          {isPending ? (
            <div className="space-y-4" aria-busy="true" aria-label="Loading orders">
              <Skeleton className="h-14 rounded-none" />
              {Array.from({ length: 5 }, (_, i) => (
                <Skeleton key={i} className="h-20 rounded" />
              ))}
            </div>
          ) : isError && !data ? (
            <div role="alert" className="flex flex-col items-center rounded bg-surface px-6 py-12 text-center">
              <p className="text-sm font-medium text-text">Couldn't load orders</p>
              <p className="mt-1 text-sm text-text-muted">{badDates ? error.message : 'Check your connection and try again.'}</p>
              {badDates ? null : (
                <Button variant="secondary" className="mt-4" onClick={() => refetch()} disabled={isRefetching}>
                  Try again
                </Button>
              )}
            </div>
          ) : orders.length === 0 ? (
            <NothingFound />
          ) : (
            // Dimmed while new dates or filters load, so the old list isn't mistaken for the new one.
            <div className={cn('transition-opacity duration-150', isPlaceholderData && 'opacity-50')} aria-busy={isPlaceholderData}>
              <div className="flex min-h-14 items-center justify-between gap-3 bg-border-subtle px-4">
                <p className="text-xs tracking-wider text-text-muted uppercase" aria-live="polite">
                  Showing {total} {total === 1 ? 'order' : 'orders'}.
                </p>
                <Tip label={allLoaded ? 'Print this list' : 'Ready to print once every order is loaded'}>
                  <button
                    type="button"
                    aria-label="Print this list"
                    aria-disabled={!allLoaded}
                    onClick={() => allLoaded && openPreview()}
                    className={cn(iconButton, 'aria-disabled:opacity-40')}
                  >
                    <Printer size={22} strokeWidth={1.75} />
                  </button>
                </Tip>
              </div>
              <ul className="mt-4 space-y-4" aria-label="Orders">
                {orders.map((order) => (
                  <FulfillmentRow key={order.id} order={order} />
                ))}
              </ul>
              {hasNextPage && !isPlaceholderData ? (
                <div className="flex justify-center pt-6">
                  <Button variant="secondary" onClick={() => fetchNextPage()} disabled={isFetchingNextPage} className="h-11 min-w-40 lg:h-10">
                    {isFetchingNextPage ? <Loader2 size={16} className="animate-spin" /> : null}
                    Load more
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </div>

        <PageFooter />
      </div>
      {previewOpen ? <FulfillmentPrintPreview orders={orders} onClose={preview.close} /> : null}
    </Tooltip.Provider>
  )
}

/** When, where and who: three columns on wide screens, stacked on phones. */
function FulfillmentRow({ order }: { order: Order }) {
  const place = fulfillmentPlace(order)
  const Icon = order.fulfillment === 'delivery' ? Truck : ShoppingBag
  return (
    <li className="flex items-center gap-3 rounded bg-surface py-4 pr-2 pl-4 lg:pr-4">
      <Icon
        size={22}
        strokeWidth={1.75}
        className="shrink-0 self-start text-text-faint"
        role="img"
        aria-label={order.fulfillment === 'delivery' ? 'Delivery' : 'Pickup'}
      />
      <div className="grid min-w-0 flex-1 gap-x-6 gap-y-3 text-[15px] leading-[22px] text-text md:grid-cols-[8rem_minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[8rem_minmax(0,1fr)_minmax(0,2fr)]">
        <div>
          <p>{formatDueDay(order)}</p>
          <p className="text-xs leading-[22px] tracking-wider text-text-muted">{formatDueWindow(order)}</p>
        </div>
        <div className="min-w-0 break-words">
          <p>{place.line1}</p>
          <p>{place.line2}</p>
        </div>
        <div className="min-w-0 break-words">
          <p>{order.customer.name}</p>
          <p className="text-xs leading-[22px] tracking-wider text-text-muted">{order.customer.phone}</p>
        </div>
      </div>
      <Tip label="View order">
        <Link to={`/orders/${order.id}`} aria-label={`View order for ${order.customer.name}`} className={cn(iconButton, 'shrink-0')}>
          <Eye size={22} strokeWidth={1.75} />
        </Link>
      </Tip>
    </li>
  )
}
