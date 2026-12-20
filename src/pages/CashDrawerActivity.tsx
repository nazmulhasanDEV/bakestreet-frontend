import { useState } from 'react'
import * as Tooltip from '@radix-ui/react-tooltip'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ChevronDown } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { PageFooter } from '@/components/layout/PageFooter'
import { DateRangeForm, FilterChips } from '@/components/orders/OrderControls'
import { NothingFound } from '@/components/orders/OrderResults'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'
import { initials } from '@/lib/initials'
import { formatMoney, formatSignedMoney } from '@/lib/money'
import { addDays, bakeryClock, bakeryDay, validDay } from '@/lib/time'
import { useUpdateParams } from '@/lib/useUpdateParams'
import { ApiError } from '@/services/http'
import { reportsService } from '@/services/reportsService'
import type { CashDrawerDay, CashDrawersReport } from '@/types/reports'

const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short' })
const monthDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })
// A little darker than text-muted, to stay readable on grey.
const caption = 'text-[13px] text-text/70'
const label = `${caption} tracking-wider uppercase`
const signColor = (amount: number) => (amount < 0 ? 'text-danger' : 'text-success')

/**
 * Reports → Payments → Cash Drawer Activity: the cash that went into each register, day by day (the past week at first).
 * Dates and stores live in the address (?from=…&to=…&store=…).
 */
export function CashDrawerActivity() {
  const [params] = useSearchParams()
  const update = useUpdateParams()
  const to = validDay(params.get('to')) ?? bakeryDay()
  const from = validDay(params.get('from')) ?? addDays(to, -7)
  const store = (params.get('store') ?? '').split(',').filter(Boolean)
  const { data, isError, error, refetch, isRefetching, isPlaceholderData } = useQuery({
    // Under 'orders', so a new payment refreshes it too.
    queryKey: ['orders', 'cash-drawers', from, to, store],
    queryFn: () => reportsService.cashDrawers({ from, to, store }),
    placeholderData: keepPreviousData,
  })
  const badDates = error instanceof ApiError && error.status === 400

  return (
    <Tooltip.Provider delayDuration={300}>
      <div className="w-full">
        <h1 className="text-[clamp(1.75rem,1.5rem+0.8vw,2.125rem)] leading-tight font-bold text-text">Cash Drawer Activity</h1>
        <p className="mt-2 text-base text-text-muted lg:text-xl">Activity across all cash drawers for the selected dates</p>

        <div className="mt-6">
          <DateRangeForm key={`${from}-${to}`} from={from} to={to} onSearch={(f, t) => update({ from: f, to: t })} noun="cash drawer activity" filled />
        </div>
        <div className="mt-6">
          <FilterChips
            filters={{ type: [], fulfillment: [], store, status: [] }}
            keys={['store']}
            onChange={(_key, stores) => update({ store: stores.join(',') })}
          />
        </div>

        <div className="mt-4">
          {data ? (
            data.days.length === 0 ? (
              <NothingFound />
            ) : (
              // Dimmed while other dates or stores load, so the old figures aren't mistaken for the new ones.
              <div className={cn('space-y-4 transition-opacity duration-150', isPlaceholderData && 'opacity-50')} aria-busy={isPlaceholderData}>
                {data.days.map((day, i) => (
                  <Day key={day.date} day={day} startOpen={i === 0} />
                ))}
              </div>
            )
          ) : isError ? (
            <div role="alert" className="flex flex-col items-center rounded bg-surface px-6 py-12 text-center">
              <p className="text-sm font-medium text-text">Couldn't load the cash drawer activity</p>
              <p className="mt-1 text-sm text-text-muted">{badDates ? error.message : 'Check your connection and try again.'}</p>
              {badDates ? null : (
                <Button variant="secondary" className="mt-4" onClick={() => refetch()} disabled={isRefetching}>
                  Try again
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-4" aria-busy="true" aria-label="Loading cash drawer activity">
              <Skeleton className="h-72 rounded" />
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} className="h-24 rounded" />
              ))}
            </div>
          )}
        </div>

        <PageFooter />
      </div>
    </Tooltip.Provider>
  )
}

/** One day; its drawers open and close with a click. Several days can be open at once. */
function Day({ day, startOpen }: { day: CashDrawersReport['days'][number]; startOpen: boolean }) {
  const [open, setOpen] = useState(startOpen)
  const date = new Date(`${day.date}T00:00`)
  const panelId = `drawers-${day.date}`
  return (
    <section aria-label={monthDay.format(date)} className="rounded bg-surface">
      <h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((v) => !v)}
          className="grid w-full grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-3 rounded px-4 py-7 text-left transition-colors duration-150 active:bg-black/5 lg:hover:bg-black/[0.02]"
        >
          <span>
            <span className={cn('block', label)}>{weekday.format(date)}</span>
            <span className="mt-1 block text-lg font-bold text-text">{monthDay.format(date)}</span>
          </span>
          <span>
            <span className={cn('block', label)}>Net Activity</span>
            <span className={cn('tabular mt-1 block text-lg font-bold', signColor(day.net))}>{formatSignedMoney(day.net)}</span>
          </span>
          <ChevronDown size={22} className={cn('mr-1 text-text-muted transition-transform duration-200', open && 'rotate-180')} aria-hidden />
        </button>
      </h2>
      <div id={panelId} hidden={!open} className="space-y-5 px-2 pt-2 pb-4 sm:px-4">
        {day.drawers.map((drawer) => (
          <Drawer key={drawer.id} drawer={drawer} />
        ))}
      </div>
    </section>
  )
}

function Drawer({ drawer }: { drawer: CashDrawerDay }) {
  return (
    <section aria-label={`Cash drawer ${drawer.name}`} className="rounded bg-bg px-3 py-5 sm:px-4">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4 border-b border-border pb-4">
        <div className="flex items-center gap-2">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gold/60 text-base font-semibold text-text" aria-hidden>
            {drawer.badge}
          </span>
          <div>
            <p className={label}>Cash Drawer</p>
            <h3 className="mt-0.5 text-[17px] font-bold text-text">{drawer.name}</h3>
          </div>
        </div>
        <dl className="flex flex-wrap gap-x-3 gap-y-2 text-[15px] sm:gap-x-6 sm:text-[17px]">
          {[
            { term: 'Opening', value: formatMoney(drawer.opening), className: 'text-text' },
            { term: 'Net Activity', value: formatSignedMoney(drawer.net), className: signColor(drawer.net) },
            { term: 'Closing', value: formatMoney(drawer.closing), className: 'font-bold text-text' },
          ].map((figure) => (
            <div key={figure.term}>
              <dt className={cn(label, 'max-sm:text-[11px]')}>{figure.term}</dt>
              <dd className={cn('tabular mt-0.5', figure.className)}>{figure.value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <ul className="mt-3">
        {drawer.entries.map((entry) => (
          <li key={entry.id} className="flex items-start gap-2 py-1.5">
            <span className="mt-1 flex size-8 shrink-0 items-center justify-center rounded-full bg-text text-xs font-medium text-white" aria-hidden title={entry.takenBy}>
              {initials(entry.takenBy)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] text-text">
                Cash Sale<span className="sr-only"> taken by {entry.takenBy}</span>
              </p>
              <p className={caption}>{bakeryClock(entry.at)}</p>
            </div>
            <p className={cn('tabular text-[15px] font-bold', signColor(entry.amount))}>{formatSignedMoney(entry.amount)}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
