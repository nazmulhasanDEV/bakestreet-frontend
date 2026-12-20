import { useState, type FormEvent, type ReactNode } from 'react'
import * as Tooltip from '@radix-ui/react-tooltip'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { PageFooter } from '@/components/layout/PageFooter'
import { FilterChips } from '@/components/orders/OrderControls'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'
import { formatMoney, percentOf } from '@/lib/money'
import { bakeryDay, BAKERY_TIME_ZONE, validDay } from '@/lib/time'
import { useUpdateParams } from '@/lib/useUpdateParams'
import { reportsService } from '@/services/reportsService'
import type { Cents } from '@/types/domain'
import { CHANNEL_LABELS, type CustomerGroup, type EndOfDayReport, type SalesFigure, type StationSales } from '@/types/reports'

const longDay = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })
/** "Eastern time" */
const zoneName =
  new Intl.DateTimeFormat('en-US', { timeZone: BAKERY_TIME_ZONE, timeZoneName: 'longGeneric' })
    .formatToParts(new Date())
    .find((part) => part.type === 'timeZoneName')
    ?.value.replace('Time', 'time') ?? ''

/** "1 order", "558 orders" */
const count = (n: number, noun: string) => `${n.toLocaleString('en-US')} ${noun}${n === 1 ? '' : 's'}`
const methodLabels = { card: 'Card', cash: 'Cash', other: 'Other', unpaid: 'Unpaid' } as const
// A little darker than text-muted, to stay readable on the grey tiles.
const caption = 'text-[13px] tracking-wide text-text/70'

/**
 * Reports → End of Day: what was sold and what was paid on one day (today at first), in the bakery's time zone.
 * The date and stores live in the address (?date=…&store=…).
 */
export function EndOfDay() {
  const [params] = useSearchParams()
  const update = useUpdateParams()
  const date = validDay(params.get('date')) ?? bakeryDay()
  const store = (params.get('store') ?? '').split(',').filter(Boolean)
  const { data, isError, refetch, isRefetching, isPlaceholderData } = useQuery({
    // Under 'orders', so a payment or an edited order refreshes it too.
    queryKey: ['orders', 'end-of-day', date, store],
    queryFn: () => reportsService.endOfDay({ date, store }),
    placeholderData: keepPreviousData,
  })

  return (
    <Tooltip.Provider delayDuration={300}>
      <div className="w-full">
        <h1 className="text-[clamp(1.75rem,1.5rem+0.8vw,2.125rem)] leading-tight font-bold text-text">End of Day Report</h1>
        <p className="mt-2 text-base text-text-muted lg:text-xl">
          {longDay.format(new Date(`${date}T00:00`))} · {zoneName}
        </p>

        <div className="mt-6">
          <DateForm key={date} date={date} onSearch={(day) => update({ date: day })} />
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
            // Dimmed while another day or store loads, so the old figures aren't mistaken for the new ones.
            <div className={cn('space-y-5 transition-opacity duration-150', isPlaceholderData && 'opacity-50')} aria-busy={isPlaceholderData}>
              <Sales sales={data.sales} />
              <Transactions transactions={data.transactions} />
            </div>
          ) : isError ? (
            <div role="alert" className="flex flex-col items-center rounded bg-surface px-6 py-12 text-center">
              <p className="text-sm font-medium text-text">Couldn't load the report</p>
              <p className="mt-1 text-sm text-text-muted">Check your connection and try again.</p>
              <Button variant="secondary" className="mt-4" onClick={() => refetch()} disabled={isRefetching}>
                Try again
              </Button>
            </div>
          ) : (
            <div className="space-y-5 rounded bg-surface p-4 sm:p-8" aria-busy="true" aria-label="Loading report">
              <Skeleton className="h-6 w-40" />
              <Skeleton className="h-36 rounded" />
              <Skeleton className="h-3 rounded-full" />
              <div className="grid gap-5 sm:grid-cols-2">
                <Skeleton className="h-36 rounded" />
                <Skeleton className="h-36 rounded" />
              </div>
              <Skeleton className="h-64 rounded" />
            </div>
          )}
        </div>

        <PageFooter />
      </div>
    </Tooltip.Provider>
  )
}

function DateForm({ date, onSearch }: { date: string; onSearch: (date: string) => void }) {
  const [value, setValue] = useState(date)
  const [error, setError] = useState('')

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!validDay(value)) return setError('Enter a valid date.')
    setError('')
    onSearch(value)
  }

  return (
    <form onSubmit={submit} noValidate>
      <div className="flex gap-3">
        <label className="relative block flex-1 sm:max-w-56">
          <span className="pointer-events-none absolute top-1.5 left-3.5 text-[11px] text-text-muted">
            Date <span aria-hidden>*</span>
          </span>
          <input
            type="date"
            required
            value={value}
            onChange={(e) => setValue(e.target.value)}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'report-date-error' : undefined}
            className={cn(
              'h-14 w-full rounded-t border-b bg-black/5 px-3.5 pt-4 text-base text-text outline-none transition-colors duration-150 focus:border-accent lg:hover:bg-black/10',
              error ? 'border-danger' : 'border-text-muted',
            )}
          />
        </label>
        <button
          type="submit"
          aria-label="Show the report for this date"
          className="flex h-14 w-16 shrink-0 items-center justify-center rounded bg-accent text-white shadow-md transition-colors duration-150 active:bg-accent-hover lg:hover:bg-accent-hover"
        >
          <Search size={22} />
        </button>
      </div>
      {error ? (
        <p id="report-date-error" role="alert" className="mt-1 text-xs text-danger">
          {error}
        </p>
      ) : null}
    </form>
  )
}

// ───────────────────────── The two cards ─────────────────────────

function Sales({ sales }: { sales: EndOfDayReport['sales'] }) {
  const { toGo, future, online, inStore, commercial, customers } = sales
  const share = (amount: Cents) => `${percentOf(amount, sales.amount)}%`
  const customerCount = customers.new.customerCount + customers.repeat.customerCount
  return (
    <ReportCard title="Sales" hint="Orders placed on this date, excluding canceled orders. Future or deferred orders may not be paid in full yet.">
      <Total label="Total Sales" amount={sales.amount} detail={count(sales.orderCount, 'order')} />

      <Heading>Orders by Fulfillment</Heading>
      <ShareBar
        parts={[
          { label: 'To-Go', amount: toGo.amount, color: 'bg-accent' },
          { label: 'Future', amount: future.amount, color: 'bg-text-faint' },
        ]}
      />
      <div className="mt-7 grid gap-5 sm:grid-cols-2">
        {[
          { label: 'To-Go', ...toGo },
          { label: 'Future', ...future },
        ].map((f) => (
          <Tile key={f.label} label={f.label} amount={f.amount} detail={`${count(f.orderCount, 'order')} · ${share(f.amount)}`}>
            <p className={cn('mt-1', caption)}>Tips {formatMoney(f.tips)}</p>
          </Tile>
        ))}
      </div>

      <Heading>Channel</Heading>
      <ShareBar
        parts={[
          { label: CHANNEL_LABELS.online, amount: online.amount, color: 'bg-accent' },
          { label: CHANNEL_LABELS.in_store, amount: inStore.amount, color: 'bg-accent-muted' },
          { label: CHANNEL_LABELS.commercial, amount: commercial.amount, color: 'bg-text-faint' },
        ]}
      />
      {/* Online and In-Store side by side where there's room: their rows would be very wide otherwise. */}
      <div className="mt-7 grid gap-5 xl:grid-cols-2">
        <Tile label={CHANNEL_LABELS.online} amount={online.amount} detail={`${count(online.orderCount, 'order')} · ${share(online.amount)}`}>
          {online.sources.length > 0 ? (
            <List>
              {online.sources.map((source) => (
                <Row key={source.name} name={source.name} figure={source} />
              ))}
            </List>
          ) : null}
        </Tile>
        <Tile label={CHANNEL_LABELS.in_store} amount={inStore.amount} detail={`${count(inStore.orderCount, 'order')} · ${share(inStore.amount)}`}>
          {inStore.stations.length > 0 ? (
            <List>
              {inStore.stations.map((station) => (
                <StationRows key={station.id} station={station} />
              ))}
            </List>
          ) : null}
        </Tile>
        <Tile
          label={CHANNEL_LABELS.commercial}
          amount={commercial.amount}
          detail={`${count(commercial.orderCount, 'order')} · ${share(commercial.amount)}`}
          className="xl:col-span-2"
        />
      </div>

      <Heading>Customers</Heading>
      <p className="mt-4 mb-3 text-[15px] text-text-muted">{count(customerCount, 'customer')}</p>
      <ShareBar
        parts={[
          { label: 'New', amount: customers.new.amount, color: 'bg-accent' },
          { label: 'Repeat', amount: customers.repeat.amount, color: 'bg-text-faint' },
        ]}
      />
      <div className="mt-7 grid gap-5 md:grid-cols-2">
        <CustomersTile label="New" group={customers.new} total={customers.new.amount + customers.repeat.amount} />
        <CustomersTile label="Repeat" group={customers.repeat} total={customers.new.amount + customers.repeat.amount} lifetime />
      </div>
    </ReportCard>
  )
}

function Transactions({ transactions }: { transactions: EndOfDayReport['transactions'] }) {
  const colors = { card: 'bg-accent', cash: 'bg-accent-muted', other: 'bg-text-faint' } as const
  return (
    <ReportCard
      title="Transactions"
      hint="Payment ledger transactions collected on this date, including balance, add-on & installment payments on orders placed earlier."
    >
      <Total label="Total Payments" amount={transactions.amount} detail={count(transactions.count, 'transaction')} />
      <div className="mt-7">
        <ShareBar parts={transactions.byMethod.map((m) => ({ label: methodLabels[m.key], amount: m.amount, color: colors[m.key] }))} />
      </div>
      <div className="mt-7 grid gap-5 sm:grid-cols-3">
        {transactions.byMethod.map((m) => (
          <Tile key={m.key} label={methodLabels[m.key]} amount={m.amount} detail={`${count(m.count, 'txn')} · ${percentOf(m.amount, transactions.amount)}%`} />
        ))}
      </div>
    </ReportCard>
  )
}

// ───────────────────────── Pieces ─────────────────────────

function ReportCard({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="rounded bg-surface p-4 sm:p-8">
      <h2 className="text-xl font-bold text-text">{title}</h2>
      <p className="mt-2 mb-5 text-[15px] text-text-muted">{hint}</p>
      {children}
    </section>
  )
}

const Heading = ({ children }: { children: ReactNode }) => <h3 className="mt-7 mb-4 text-lg font-bold text-text">{children}</h3>

function Total({ label, amount, detail }: { label: string; amount: Cents; detail: string }) {
  return (
    <div className="rounded border-l-4 border-accent bg-tile px-5 py-8 sm:px-7">
      <p className={cn(caption, 'uppercase')}>{label}</p>
      <p className="tabular mt-1 text-[clamp(1.5rem,1.3rem+0.8vw,1.75rem)] font-bold text-accent">{formatMoney(amount)}</p>
      <p className="mt-1 text-[15px] text-text/70">{detail}</p>
    </div>
  )
}

/** One bar split by amount, with its legend. Empty when nothing was sold. */
function ShareBar({ parts }: { parts: { label: string; amount: Cents; color: string }[] }) {
  const total = parts.reduce((sum, p) => sum + p.amount, 0)
  return (
    <>
      <div className="flex h-2.5 overflow-hidden rounded-full bg-border-subtle" aria-hidden>
        {parts.map((p) => (p.amount > 0 ? <div key={p.label} className={p.color} style={{ width: `${(p.amount / total) * 100}%` }} /> : null))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1">
        {parts.map((p) => (
          <li key={p.label} className={cn('flex items-center gap-1.5', caption)}>
            <span className={cn('size-2 rounded-full', p.color)} aria-hidden />
            {p.label} {percentOf(p.amount, total)}%
          </li>
        ))}
      </ul>
    </>
  )
}

function Tile({ label, amount, detail, className, children }: { label: string; amount: Cents; detail: string; className?: string; children?: ReactNode }) {
  return (
    <div className={cn('min-w-0 rounded bg-tile p-4 sm:p-6', className)}>
      <p className="tabular text-[22px] font-bold text-text">{formatMoney(amount)}</p>
      <p className={cn('mt-1 uppercase', caption)}>{label}</p>
      <p className={caption}>{detail}</p>
      {children}
    </div>
  )
}

const List = ({ children }: { children: ReactNode }) => <ul className="mt-5 rounded bg-surface px-4">{children}</ul>

function Row({ name, note, figure, nested = false, divided = true }: { name: string; note?: string; figure: SalesFigure; nested?: boolean; divided?: boolean }) {
  return (
    <li className={cn('flex items-center justify-between gap-4 border-border-subtle py-3.5 first:border-t-0', divided && 'border-t', nested && 'pl-4')}>
      <div className="min-w-0 text-[15px] break-words text-text">
        {name}
        {note ? <p className={caption}>{note}</p> : null}
      </div>
      <div className="shrink-0 text-right">
        <p className="tabular text-[15px] font-bold text-text">{formatMoney(figure.amount)}</p>
        <p className={cn('mt-0.5', caption)}>{count(figure.orderCount, 'order')}</p>
      </div>
    </li>
  )
}

/** A register, then its cash and card; when everything was paid one way, that's noted under its name instead. */
function StationRows({ station }: { station: StationSales }) {
  if (station.byMethod.length === 1) return <Row name={station.name} note={methodLabels[station.byMethod[0]!.key]} figure={station} divided={false} />
  return (
    <>
      <Row name={station.name} figure={station} divided={false} />
      {station.byMethod.map((m) => (
        <Row key={m.key} name={methodLabels[m.key]} figure={m} nested />
      ))}
    </>
  )
}

function CustomersTile({ label, group, total, lifetime = false }: { label: string; group: CustomerGroup; total: Cents; lifetime?: boolean }) {
  return (
    <Tile label={label} amount={group.amount} detail={`${count(group.customerCount, 'customer')} · ${percentOf(group.amount, total)}%`}>
      {group.top.length > 0 ? (
        <>
          <p className={cn('mt-5 uppercase', caption)}>Top 5</p>
          <ul className="mt-2 divide-y divide-border-subtle rounded bg-surface px-4">
            {group.top.map((customer) => (
              <li key={customer.id} className="flex items-center justify-between gap-4 py-3.5">
                <div className="min-w-0 text-[15px] break-words text-text">
                  {customer.name}
                  {lifetime ? (
                    <p className={cn('mt-0.5', caption)}>
                      Lifetime {formatMoney(customer.lifetime.amount)} · {count(customer.lifetime.orderCount, 'order')}
                    </p>
                  ) : null}
                </div>
                <p className="tabular shrink-0 text-[15px] font-bold text-text">{formatMoney(customer.amount)}</p>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </Tile>
  )
}
