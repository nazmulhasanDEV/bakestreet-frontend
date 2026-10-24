import { useCallback, useState } from 'react'
import {
  DateRangeForm,
  FilterChips,
  InfoBanner,
  LayoutToggle,
  OrdersTabs,
  RangeDays,
  RangeSelect,
  UpcomingDays,
} from '@/components/orders/OrderControls'
import { NothingFound, OrdersFeed } from '@/components/orders/OrderResults'
import { useOrdersUrlState } from '@/components/orders/useOrders'
import * as Tooltip from '@radix-ui/react-tooltip'
import type { ListOrdersParams, OrderFilters } from '@/types/orders'

export function Orders() {
  const { view, layout, range, date, from, to, filters, update } = useOrdersUrlState()
  const [futureCount, setFutureCount] = useState<number | undefined>()
  const [upcomingDay, setUpcomingDay] = useState<string | null | undefined>()
  const onDefaultDay = useCallback((d: string | null) => setUpcomingDay(d), [])

  const setFilter = (key: keyof OrderFilters, values: string[]) => update({ [key]: values })

  let params: ListOrdersParams | null = null
  let banner: React.ReactNode = null
  let controls: React.ReactNode = null

  if (view === 'recent') {
    params = { view, range, ...filters }
    banner = (
      <InfoBanner action={<RangeSelect value={range} onChange={(r) => update({ range: r === 'today' ? null : r })} />}>
        {futureCount === undefined ? 'Future orders' : `${futureCount} future ${futureCount === 1 ? 'order' : 'orders'}`}
      </InfoBanner>
    )
    controls = <FilterChips filters={filters} keys={['type', 'fulfillment', 'store', 'status']} onChange={setFilter} />
  } else if (view === 'upcoming') {
    const upcomingFilters = { ...filters, status: [] }
    params = upcomingDay ? { view, date: upcomingDay, ...upcomingFilters } : null
    banner = <InfoBanner>Orders due in the upcoming days</InfoBanner>
    controls = (
      <>
        <FilterChips filters={filters} keys={['type', 'fulfillment', 'store']} onChange={setFilter} />
        <UpcomingDays filters={upcomingFilters} selected={date} onSelect={(d) => update({ date: d })} onDefault={onDefaultDay} />
      </>
    )
  } else if (view === 'canceled') {
    params = { view, ...filters, status: [] }
    banner = <InfoBanner>Canceled orders with due date &gt; 30 days ago</InfoBanner>
    controls = <FilterChips filters={filters} keys={['type', 'fulfillment', 'store']} onChange={setFilter} />
  } else {
    const rangeFilters = { ...filters, status: [] }
    // A day card narrows the list to that day.
    const day = from && to && date && date >= from && date <= to ? date : undefined
    params = from && to ? { view, from: day ?? from, to: day ?? to, ...rangeFilters } : null
    banner = <InfoBanner>Orders due within the specified date range</InfoBanner>
    controls = (
      <>
        <DateRangeForm key={`${from}-${to}`} from={from} to={to} onSearch={(f, t) => update({ from: f, to: t, date: null })} />
        <FilterChips filters={filters} keys={['type', 'fulfillment', 'store']} onChange={setFilter} />
        {from && to ? <RangeDays from={from} to={to} filters={rangeFilters} selected={day} onSelect={(d) => update({ date: d })} /> : null}
      </>
    )
  }

  return (
    <Tooltip.Provider delayDuration={300}>
      <div className="w-full space-y-4">
        <div className="flex items-start justify-between gap-3">
          <h1 className="text-[clamp(1.5rem,1.3rem+0.6vw,1.75rem)] font-bold text-text">Orders</h1>
          <LayoutToggle layout={layout} onChange={(l) => update({ layout: l === 'cards' ? null : l })} />
        </div>

        <OrdersTabs
          view={view}
          onChange={(v) =>
            // Tab-specific params don't carry over; filters do.
            update({ search: v === 'recent' ? null : v, range: null, date: null, from: null, to: null, status: v === 'recent' || v === 'range' ? filters.status : null })
          }
        />

        <div className="space-y-4">
          {banner}
          {controls}
          {params ? (
            <OrdersFeed
              key={view}
              params={params}
              layout={layout}
              showCount={view === 'recent' || view === 'range'}
              onFutureCount={view === 'recent' ? setFutureCount : undefined}
            />
          ) : view === 'range' || (view === 'upcoming' && upcomingDay === null) ? (
            <NothingFound />
          ) : null}
        </div>
      </div>
    </Tooltip.Provider>
  )
}
