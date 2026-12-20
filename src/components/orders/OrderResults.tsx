import { useEffect, useState } from 'react'
import type { InfiniteData, UseInfiniteQueryResult } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import { OrderCard } from '@/components/orders/OrderCard'
import { ItemProgressDialog } from '@/components/orders/ItemProgressDialog'
import { OrderProgressDialog } from '@/components/orders/OrderProgressDialog'
import { OrderRow } from '@/components/orders/OrderRow'
import { PrintOrderFlow } from '@/components/orders/PrintOrderFlow'
import { useOrdersList, type OrdersLayout } from '@/components/orders/useOrders'
import { NoResults } from '@/components/ui/NoResults'
import { cn } from '@/lib/cn'
import { ApiError } from '@/services/http'
import type { ListOrdersParams, Order, OrdersView } from '@/types/orders'

export function NothingFound({ hint = true }: { hint?: boolean }) {
  return (
    <NoResults
      className="rounded border border-border bg-bg"
      title="Nothing found"
      hint={hint ? 'Please change your search criteria & try again.' : undefined}
    />
  )
}

function LoadingList({ layout }: { layout: OrdersLayout }) {
  return (
    <div className={cn(layout === 'cards' ? 'space-y-4' : 'space-y-2')} aria-busy="true" aria-label="Loading orders">
      {Array.from({ length: 3 }, (_, i) =>
        layout === 'cards' ? (
          <div key={i} className="flex gap-4 rounded bg-surface p-4">
            <Skeleton className="size-24 rounded-none sm:size-48" />
            <div className="flex-1 space-y-3">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-3.5 w-56" />
              <Skeleton className="h-3.5 w-64" />
              <Skeleton className="h-3.5 w-48" />
            </div>
          </div>
        ) : (
          <Skeleton key={i} className="h-14 w-full rounded" />
        ),
      )}
    </div>
  )
}

/** Any paged list of orders: the Orders tabs, a customer's orders, … */
export type OrdersQuery = UseInfiniteQueryResult<InfiniteData<{ items: Order[]; total: number; nextCursor: string | null }>>

interface OrderResultsProps {
  query: OrdersQuery
  /** Which card lines to show ("ordered … ago" only on Recent). */
  view: OrdersView
  layout: OrdersLayout
  showCount: boolean
  /** The Calendar's list: one plain card per row, every order loaded, progress by item. */
  simple?: boolean
}

export function OrderResults({ query, view, layout, showCount, simple = false }: OrderResultsProps) {
  const { data, isPending, isError, error, refetch, isRefetching, hasNextPage, fetchNextPage, isFetchingNextPage, isFetchNextPageError } = query
  const [progressFor, setProgressFor] = useState<string | null>(null)
  const [printFor, setPrintFor] = useState<string | null>(null)

  // After a failed page it stops, and "Load more" lets the user try again.
  const loadRest = simple && hasNextPage && !isFetchingNextPage && !isFetchNextPageError
  useEffect(() => {
    if (loadRest) void fetchNextPage()
  }, [loadRest, fetchNextPage])

  const orders = data?.pages.flatMap((p) => p.items) ?? []
  const total = data?.pages[0]?.total ?? 0
  // Dialogs read the order from the cache, so they show fresh progress/print state.
  const progressOrder = orders.find((o) => o.id === progressFor)
  const printOrder = orders.find((o) => o.id === printFor)

  if (isPending) return <LoadingList layout={layout} />
  if (isError && !data) {
    return (
      <div role="alert" className="flex flex-col items-center rounded bg-surface px-6 py-12 text-center">
        <p className="text-sm font-medium text-text">Couldn't load orders</p>
        <p className="mt-1 text-sm text-text-muted">
          {error instanceof ApiError && error.status === 400 ? error.message : 'Check your connection and try again.'}
        </p>
        {error instanceof ApiError && error.status === 400 ? null : (
          <Button variant="secondary" className="mt-4" onClick={() => refetch()} disabled={isRefetching}>
            Try again
          </Button>
        )}
      </div>
    )
  }
  if (orders.length === 0) return <NothingFound />

  const handlers = (order: Order) => ({
    onProgress: () => setProgressFor(order.id),
    onPrint: () => setPrintFor(order.id),
  })

  return (
    <div className="space-y-4">
      {showCount ? (
        <p className="text-base text-text-muted" aria-live="polite">
          Showing {total} {total === 1 ? 'order' : 'orders'}
        </p>
      ) : null}

      {layout === 'cards' ? (
        <div className={simple ? 'space-y-8' : 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,37rem),1fr))] gap-4'}>
          {orders.map((order) => (
            <OrderCard key={order.id} order={order} view={view} simple={simple} {...handlers(order)} />
          ))}
        </div>
      ) : (
        <div className="overflow-hidden rounded bg-surface">
          <table className="w-full text-left">
            <thead className="hidden border-b border-border-subtle text-xs text-text-muted md:table-header-group">
              <tr>
                <th className="py-2.5 pl-4 font-medium">Customer</th>
                <th className="py-2.5 font-medium">Due</th>
                <th className="hidden py-2.5 font-medium lg:table-cell">Fulfillment</th>
                <th className="py-2.5 text-right font-medium">Total</th>
                <th className="py-2.5 pr-6 text-right font-medium">Items</th>
                {view === 'recent' ? <th className="hidden py-2.5 pr-6 font-medium xl:table-cell">Ordered</th> : null}
                <th className="py-2.5 pr-4 text-right font-medium">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="block md:table-row-group">
              {orders.map((order) => (
                <OrderRow key={order.id} order={order} view={view} {...handlers(order)} />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {hasNextPage ? (
        <div className="flex justify-center pt-2">
          <Button variant="secondary" onClick={() => fetchNextPage()} disabled={isFetchingNextPage} className="h-11 min-w-40 lg:h-10">
            {isFetchingNextPage ? <Loader2 size={16} className="animate-spin" /> : null}
            Load more
          </Button>
        </div>
      ) : null}

      {progressOrder && simple ? (
        <ItemProgressDialog order={progressOrder} onClose={() => setProgressFor(null)} />
      ) : progressOrder ? (
        <OrderProgressDialog order={progressOrder} open onOpenChange={(open) => !open && setProgressFor(null)} />
      ) : null}
      {printOrder ? <PrintOrderFlow order={printOrder} onDone={() => setPrintFor(null)} /> : null}
    </div>
  )
}

/** The Orders page's list for one tab, reporting the "future orders" count up to the banner. */
export function OrdersFeed({
  params,
  layout,
  showCount,
  onFutureCount,
  simple,
}: {
  params: ListOrdersParams
  layout: OrdersLayout
  showCount: boolean
  onFutureCount?: (count: number | undefined) => void
  simple?: boolean
}) {
  const query = useOrdersList(params)
  const futureCount = query.data?.pages[0]?.futureCount
  useEffect(() => onFutureCount?.(futureCount), [futureCount, onFutureCount])
  return <OrderResults query={query} view={params.view} layout={layout} showCount={showCount} simple={simple} />
}
