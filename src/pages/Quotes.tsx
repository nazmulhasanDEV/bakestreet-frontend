import { useSearchParams } from 'react-router-dom'
import * as Tooltip from '@radix-ui/react-tooltip'
import { useQuery } from '@tanstack/react-query'
import { DateRangeForm, InfoBanner } from '@/components/orders/OrderControls'
import { QuoteCard } from '@/components/quotes/QuoteCard'
import { Button } from '@/components/ui/Button'
import { NoResults } from '@/components/ui/NoResults'
import { Skeleton } from '@/components/ui/Skeleton'
import { UnderlineTabs } from '@/components/ui/UnderlineTabs'
import { dayKeyOf as dayKey, useNow } from '@/lib/time'
import { quoteService } from '@/services/quoteService'
import type { QuotesView } from '@/types/quotes'

const TABS: { value: QuotesView; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'active', label: 'Active' },
  { value: 'range', label: 'Date Range' },
]

/** A list of quote cards: pending, active, or one date range. */
function QuoteList({ view, from, to }: { view: QuotesView; from?: string; to?: string }) {
  const now = useNow(60_000)
  const { data, isPending, isError, refetch, isRefetching } = useQuery({
    queryKey: ['quotes', view, from, to],
    queryFn: () => (view === 'range' ? quoteService.range(from!, to!) : quoteService[view]()),
  })

  if (isPending) {
    return (
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,37rem),1fr))] gap-4" aria-busy="true" aria-label="Loading quotes">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex gap-4 rounded bg-surface p-4">
            <Skeleton className="size-24 shrink-0 sm:size-48" />
            <div className="flex-1 space-y-3">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-3 w-32" />
              <Skeleton className="h-3 w-44" />
            </div>
          </div>
        ))}
      </div>
    )
  }
  if (isError && !data) {
    return (
      <div role="alert" className="flex flex-col items-center rounded bg-surface px-6 py-12 text-center">
        <p className="text-base font-medium text-text">Couldn't load quotes</p>
        <p className="mt-1 text-sm text-text-muted">Check your connection and try again.</p>
        <Button variant="secondary" className="mt-4" onClick={() => refetch()} disabled={isRefetching}>
          Try again
        </Button>
      </div>
    )
  }
  if (data.items.length === 0) {
    return view === 'pending' ? (
      <NoResults className="rounded border border-border bg-bg" title="No pending quotes" hint="New quote requests from customers show up here." />
    ) : view === 'active' ? (
      <NoResults className="rounded border border-border bg-bg" title="No active quotes" hint="Quotes you send show up here until they expire." />
    ) : (
      <NoResults className="rounded border border-border bg-bg" title="Nothing found" hint="Please change your search criteria & try again." />
    )
  }
  return (
    <>
      <p className="text-xs tracking-widest text-text-muted uppercase">
        Showing {data.total} {data.total === 1 ? 'quote' : 'quotes'}
      </p>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,37rem),1fr))] gap-4">
        {data.items.map((q) => (
          <QuoteCard key={q.id} quote={q} now={now} />
        ))}
      </div>
    </>
  )
}

/** Quotes: custom cake requests waiting for (or already given) a price. */
export function Quotes() {
  const [params, setParams] = useSearchParams()
  const tab = TABS.some((t) => t.value === params.get('tab')) ? (params.get('tab') as QuotesView) : 'pending'
  // Date Range opens on the coming week.
  const today = new Date()
  const range = {
    from: params.get('from') ?? dayKey(today),
    to: params.get('to') ?? dayKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 7)),
  }

  return (
    <Tooltip.Provider delayDuration={300}>
      <div className="w-full space-y-4">
        <h1 className="text-[clamp(1.5rem,1.3rem+0.6vw,1.75rem)] font-bold text-text">Quotes</h1>
        <UnderlineTabs
          tabs={TABS}
          value={tab}
          label="Quote views"
          onChange={(v) => setParams(v === 'pending' ? {} : { tab: v }, { replace: true })}
        />
        {tab === 'pending' ? (
          <>
            <InfoBanner>Quote requests awaiting your quote. Timely responses go a long way in improving customer satisfaction &amp; generating more business.</InfoBanner>
            <QuoteList view="pending" />
          </>
        ) : tab === 'active' ? (
          <>
            <InfoBanner>Quotes sent to customers that haven&apos;t expired yet</InfoBanner>
            <QuoteList view="active" />
          </>
        ) : (
          <>
            <InfoBanner>Quotes with due date within the specified date range</InfoBanner>
            <DateRangeForm key={`${range.from}-${range.to}`} noun="quotes" from={range.from} to={range.to} onSearch={(from, to) => setParams({ tab: 'range', from, to }, { replace: true })} />
            <QuoteList view="range" from={range.from} to={range.to} />
          </>
        )}
      </div>
    </Tooltip.Provider>
  )
}
