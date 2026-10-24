import { useCustomerOrders, useCustomerQuotes } from '@/components/customers/useCustomers'
import { NothingFound, OrderResults } from '@/components/orders/OrderResults'
import { QuoteCard } from '@/components/quotes/QuoteCard'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import { useNow } from '@/lib/time'

/** A customer's orders, newest first (profile page and the customer popup). */
export function CustomerOrders({ id }: { id: string }) {
  const query = useCustomerOrders(id, true)
  return <OrderResults query={query} view="recent" layout="cards" showCount={false} />
}

/** A customer's quote requests, soonest event first. */
export function CustomerQuotes({ id }: { id: string }) {
  const now = useNow(60_000)
  const { data, isPending, isError, refetch, isRefetching } = useCustomerQuotes(id, true)
  if (isPending) return <Skeleton className="h-40 w-full rounded" aria-label="Loading quotes" />
  if (isError && !data) {
    return (
      <div role="alert" className="flex flex-col items-center rounded bg-surface px-6 py-12 text-center">
        <p className="text-sm font-medium text-text">Couldn't load quotes</p>
        <Button variant="secondary" className="mt-4" onClick={() => refetch()} disabled={isRefetching}>
          Try again
        </Button>
      </div>
    )
  }
  if (data.items.length === 0) return <NothingFound hint={false} />
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,37rem),1fr))] gap-4">
      {data.items.map((q) => (
        <QuoteCard key={q.id} quote={q} now={now} />
      ))}
    </div>
  )
}
