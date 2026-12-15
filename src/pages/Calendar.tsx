import { useMemo, useRef } from 'react'
import * as Tooltip from '@radix-ui/react-tooltip'
import { useSearchParams } from 'react-router-dom'
import { OrdersCalendar } from '@/components/calendar/OrdersCalendar'
import { PageFooter } from '@/components/layout/PageFooter'
import { FilterChips } from '@/components/orders/OrderControls'
import { OrdersFeed } from '@/components/orders/OrderResults'
import { useRangeDays } from '@/components/orders/useOrders'
import { Button } from '@/components/ui/Button'
import { formatDollars } from '@/lib/money'
import { dayKeyOf, validDay, bakeryDay } from '@/lib/time'
import { useUpdateParams } from '@/lib/useUpdateParams'
import type { OrderFilters } from '@/types/orders'

const dayTitle = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' })

/**
 * Planner → Calendar: a month of orders by due day, and the picked day's orders (today's at first).
 * Canceled orders aren't counted. The month, day and stores live in the address (?month=2026-12&date=…&store=…).
 */
export function Calendar() {
  const [params] = useSearchParams()
  const ordersRef = useRef<HTMLHeadingElement>(null)
  const today = bakeryDay()
  const selected = validDay(params.get('date')) ?? today
  const monthKey = (validDay(`${params.get('month')}-01`) ?? `${selected.slice(0, 7)}-01`).slice(0, 7)
  const storeParam = params.get('store') ?? ''

  const month = useMemo(() => new Date(`${monthKey}-01T00:00`), [monthKey])
  const filters: OrderFilters = useMemo(
    () => ({ type: [], fulfillment: [], store: storeParam.split(',').filter(Boolean), status: ['confirmed'] }),
    [storeParam],
  )
  const lastDay = dayKeyOf(new Date(month.getFullYear(), month.getMonth() + 1, 0))
  const { data, isError, refetch, isRefetching } = useRangeDays(`${monthKey}-01`, lastDay, filters)

  const update = useUpdateParams()

  function selectDay(day: string) {
    update({ date: day === today ? null : day, month: monthKey })
    // On small screens the day's orders start below the fold: bring them into view.
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ordersRef.current?.scrollIntoView({ block: 'nearest', behavior: smooth ? 'smooth' : 'auto' })
  }

  const totals = data && {
    orders: data.days.reduce((sum, d) => sum + d.count, 0),
    sales: data.days.reduce((sum, d) => sum + d.total, 0),
  }

  return (
    <Tooltip.Provider delayDuration={300}>
      <div className="w-full">
        <h1 className="text-[clamp(1.75rem,1.5rem+0.8vw,2.125rem)] leading-tight font-bold text-text">Calendar</h1>
        <p className="mt-2 text-base text-text-muted lg:text-[17px]">A bird's eye view of your monthly data</p>

        <div className="mt-8 space-y-4 lg:mt-12">
          <FilterChips filters={filters} keys={['store']} onChange={(_key, stores) => update({ store: stores.join(',') })} />

          {isError && !data ? (
            <div role="alert" className="flex flex-col items-center rounded bg-surface px-6 py-12 text-center">
              <p className="text-sm font-medium text-text">Couldn't load the calendar</p>
              <p className="mt-1 text-sm text-text-muted">Check your connection and try again.</p>
              <Button variant="secondary" className="mt-4" onClick={() => refetch()} disabled={isRefetching}>
                Try again
              </Button>
            </div>
          ) : (
            <>
              <dl className="grid grid-cols-2 gap-4">
                <Total label="Orders" value={totals && String(totals.orders)} />
                <Total label="Sales" value={totals && formatDollars(totals.sales)} />
              </dl>
              <OrdersCalendar
                month={month}
                onMonthChange={(m) => update({ month: dayKeyOf(m).slice(0, 7) })}
                days={data?.days}
                selected={selected}
                onSelect={selectDay}
              />
            </>
          )}
        </div>

        <h2 ref={ordersRef} className="mt-12 mb-6 scroll-mb-64 text-xl font-bold text-text" aria-live="polite">
          {dayTitle.format(new Date(`${selected}T00:00`))} Orders
        </h2>
        {/* Keyed by day, so one day's orders never show under another day's title while loading. */}
        <OrdersFeed key={selected} params={{ view: 'range', from: selected, to: selected, ...filters }} layout="cards" showCount={false} simple />

        <PageFooter />
      </div>
    </Tooltip.Provider>
  )
}

function Total({ label, value }: { label: string; value: string | undefined }) {
  return (
    <div className="flex flex-col-reverse items-center rounded-sm bg-border-subtle px-4 py-4">
      <dt className="mt-1 text-xs tracking-wider text-text-muted uppercase">{label}</dt>
      <dd className="text-lg font-bold text-text tabular">{value ?? <span className="block h-7 w-20 animate-pulse rounded-md bg-black/10" />}</dd>
    </div>
  )
}
