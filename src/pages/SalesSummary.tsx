import { useState, type ReactNode } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { DateRangeForm, FilterChips } from '@/components/orders/OrderControls'
import { NothingFound } from '@/components/orders/OrderResults'
import { LoadError } from '@/components/reports/pieces'
import { ReportPage } from '@/components/reports/ReportPage'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/money'
import { showDay } from '@/lib/reportFormat'
import { addDays, bakeryMinute, validMinute } from '@/lib/time'
import { useUpdateParams } from '@/lib/useUpdateParams'
import { reportsService } from '@/services/reportsService'
import type { LedgerMethod, RegisterSummary, SalesSummaryReport } from '@/types/reports'

const OPENS = 'T05:00'
const METHOD_LABELS: Record<LedgerMethod, string> = { card: 'Card', cash: 'Cash', gift_card: 'Gift Card', check: 'Check', other: 'Other' }

/** "5:00 AM" */
const showClock = (minute: string) => {
  const [hour, rest] = [Number(minute.slice(11, 13)), minute.slice(13)]
  return `${hour % 12 || 12}${rest} ${hour < 12 ? 'AM' : 'PM'}`
}
/** "Dec 13, 2026 5:00 AM – 5:55 PM"; the second date only when it's another day. */
function showWindow(from: string, to: string): string {
  const [first, last] = [from.slice(0, 10), to.slice(0, 10)]
  return `${showDay(first)} ${showClock(from)} – ${first === last ? '' : `${showDay(last)} `}${showClock(to)}`
}
const times = (count: number) => (count > 0 ? ` (x${count})` : '')

/**
 * Reports → Sales → Sales Summary: a till receipt per register, today from 5 AM until now at first.
 * Times are the bakery's: ?from=2026-12-13T05:00&to=2026-12-13T17:55&store=…
 */
export function SalesSummary() {
  const [params] = useSearchParams()
  const update = useUpdateParams()
  // "Now" is the moment the page was opened, so the figures stay put while it's read.
  const [openedAt] = useState(() => bakeryMinute())
  const to = validMinute(params.get('to')) ?? openedAt
  const day = to.slice(0, 10)
  // Before 5 AM the business day is still yesterday's.
  const from = validMinute(params.get('from')) ?? `${to < `${day}${OPENS}` ? addDays(day, -1) : day}${OPENS}`
  const store = (params.get('store') ?? '').split(',').filter(Boolean)
  const { data, isError, error, refetch, isRefetching, isPlaceholderData } = useQuery({
    queryKey: ['orders', 'sales-summary', from, to, store],
    queryFn: () => reportsService.salesSummary({ from, to, store }),
    placeholderData: keepPreviousData,
  })

  return (
    <ReportPage title="Sales Summary" subtitle="Orders placed in this window, plus payments collected at each register.">
      <div className="mt-6">
        <DateRangeForm key={`${from}-${to}`} from={from} to={to} onSearch={(f, t) => update({ from: f, to: t })} noun="the sales summary" filled withTime />
      </div>
      <div className="mt-6">
        <FilterChips filters={{ type: [], fulfillment: [], store, status: [] }} keys={['store']} onChange={(_key, stores) => update({ store: stores.join(',') })} />
      </div>

      <div className="mt-4">
        {data ? (
          // Dimmed while another window or store loads, so the old figures aren't mistaken for the new ones.
          <div className={cn('transition-opacity duration-150', isPlaceholderData && 'opacity-50')} aria-busy={isPlaceholderData}>
            {data.registers.length === 0 ? <NothingFound /> : <Receipt report={data} window={showWindow(from, to)} />}
          </div>
        ) : isError ? (
          <LoadError what="sales summary" error={error} onRetry={() => refetch()} retrying={isRefetching} />
        ) : (
          <Skeleton className="h-[36rem] rounded" aria-busy="true" aria-label="Loading sales summary" />
        )}
      </div>
    </ReportPage>
  )
}

function Receipt({ report, window }: { report: SalesSummaryReport; window: string }) {
  return (
    <div className="rounded-sm border border-border bg-receipt px-4 py-6 font-mono text-[13px] text-text shadow-lg sm:px-7 sm:text-sm">
      <header className="pb-2 text-center">
        <h2 className="text-lg font-bold tracking-widest uppercase">Sales Summary</h2>
        <p className="mt-1.5 text-[13px] text-text/70">{window}</p>
      </header>
      <dl className="border-y border-dashed border-text-faint py-2">
        <Line label="Total Sales" amount={report.sales} />
        <Line label="Tips" amount={report.tips} />
        <Line label="Taxes" amount={report.taxes} />
        <Line label="AMOUNT COLLECTED" amount={report.collected} strong />
      </dl>
      {/* One under the other, as on a till roll; side by side where there's room. */}
      <div className="lg:columns-2 lg:gap-12 2xl:columns-3">
        {report.registers.map((register) => (
          <Register key={register.id} register={register} />
        ))}
      </div>
    </div>
  )
}

function Register({ register: r }: { register: RegisterSummary }) {
  return (
    <section aria-label={r.name} className="break-inside-avoid pt-4">
      <h3 className="mb-2 text-center text-[15px] font-bold tracking-wider uppercase">{r.name}</h3>
      <dl>
        <Line label="Total Sales" amount={r.sales} />
        <Line label="Tips" amount={r.tips.toGo + r.tips.future} />
        <Line label="ToGo" amount={r.tips.toGo} sub />
        <Line label="Future" amount={r.tips.future} sub />
        <Line label="Taxes" amount={r.taxes} />
        <Line label={`CARD${times(r.card.count)}`} amount={r.card.amount} strong />
        {r.card.brands.map((b) => (
          <Line key={b.brand} label={`${b.brand}${times(b.count)}`} amount={b.amount} sub />
        ))}
        {r.cash ? (
          <>
            <Line label={`CASH${times(r.cash.count)}`} amount={r.cash.amount} strong />
            <Line label="Opening" amount={r.cash.opening} sub />
            {r.cash.count > 0 ? <Line label={`cash_sale${times(r.cash.count)}`} amount={r.cash.amount} sub /> : null}
            <Line label="Expected balance" amount={r.cash.expected} sub />
          </>
        ) : null}
        {r.others.map((o) => (
          <Line key={o.key} label={`${METHOD_LABELS[o.key].toUpperCase()}${times(o.count)}`} amount={o.amount} strong />
        ))}
      </dl>
      <dl className="mt-2 border-y border-dashed border-text-faint pb-2">
        <Line label={`TOTAL${times(r.collected.count)}`} amount={r.collected.amount} strong />
      </dl>
    </section>
  )
}

function Line({ label, amount, strong, sub }: { label: ReactNode; amount: number; strong?: boolean; sub?: boolean }) {
  return (
    <div className={cn('flex justify-between gap-4 py-0.5', strong && 'mt-2 text-[15px] font-bold', sub && 'pl-4 text-text/70')}>
      <dt>{label}</dt>
      <dd className="tabular">{formatMoney(amount)}</dd>
    </div>
  )
}
