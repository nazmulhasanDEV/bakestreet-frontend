import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CalendarDays, ListFilter, MonitorSmartphone, RotateCw, ShoppingBag } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useCurrentUser } from '@/components/support/useSupport'
import { Button } from '@/components/ui/Button'
import { Card, CardLabel } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'
import { formatMoney, percentOf } from '@/lib/money'
import { dashboardService } from '@/services/dashboardService'
import type { Breakdown, StationSummary } from '@/types/dashboard'
import type { Cents } from '@/types/domain'
import { atBakery } from '@/lib/time'

const dateFormatter = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
})

function useDashboardSummary() {
  return useQuery({ queryKey: ['dashboard', 'summary'], queryFn: dashboardService.getSummary, refetchInterval: 60_000 })
}

/** "just now" / "5 min ago", re-evaluated every 30s. */
function useRelativeTime(since: Date): string {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(id)
  }, [])

  const minutes = Math.floor((now - since.getTime()) / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  return `${Math.floor(minutes / 60)} h ago`
}

const channelLabels = { online: 'Online', in_store: 'In-Store', commercial: 'Commercial' } as const
const paymentLabels = { card: 'Card', cash: 'Cash', other: 'Other' } as const
// Segment/dot colors, in the same order as the rows.
const breakdownColors = ['bg-accent', 'bg-accent-muted', 'bg-text-faint']

function StatTile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <Card className="md:min-h-26">
      <CardLabel>{label}</CardLabel>
      <p className="mt-2 text-base font-bold text-text tabular">{value}</p>
      {sub ? <p className="mt-1 text-xs text-text-muted">{sub}</p> : null}
    </Card>
  )
}

function BreakdownCard<K extends string>({
  label,
  rows,
  labels,
}: {
  label: string
  rows: Breakdown<K>[]
  labels: Record<K, string>
}) {
  const total = rows.reduce((sum, r) => sum + r.amount, 0)

  return (
    <Card className="px-5 py-6">
      <CardLabel>{label}</CardLabel>
      <div
        className="mt-5 flex h-1.5 overflow-hidden rounded-full bg-border-subtle"
        role="img"
        aria-label={rows.map((r) => `${labels[r.key]} ${percentOf(r.amount, total)}%`).join(', ')}
      >
        {rows.map((r, i) =>
          r.amount > 0 ? (
            <div key={r.key} className={breakdownColors[i]} style={{ width: `${percentOf(r.amount, total)}%` }} />
          ) : null,
        )}
      </div>
      <ul className="mt-4 space-y-2">
        {rows.map((r, i) => (
          <li key={r.key} className="flex items-center gap-2 text-sm">
            <span className={cn('size-1.5 shrink-0 rounded-full', breakdownColors[i])} aria-hidden />
            <span className="flex-1 text-text-muted">{labels[r.key]}</span>
            <span className="text-text tabular">{formatMoney(r.amount)}</span>
            <span className="w-7 text-right text-[11px] text-text-muted tabular">{percentOf(r.amount, total)}%</span>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function FulfillmentCard({
  icon: Icon,
  label,
  amount,
  orderCount,
}: {
  icon: LucideIcon
  label: string
  amount: Cents
  orderCount: number
}) {
  return (
    <Card className="py-5">
      <div className="flex items-center gap-2">
        <Icon size={22} strokeWidth={1.5} className="text-text-muted" />
        <CardLabel>{label}</CardLabel>
      </div>
      <p className="mt-2 text-base font-bold text-text tabular">{formatMoney(amount)}</p>
      <p className="mt-1 text-xs text-text-muted">
        {orderCount} {orderCount === 1 ? 'order' : 'orders'}
      </p>
    </Card>
  )
}

const methodLabels = { card: 'Card', cash: 'Cash', other: 'Other' } as const

function StationCard({ station }: { station: StationSummary }) {
  return (
    <Card className="py-4">
      <div className="flex items-center gap-2">
        {station.kind === 'virtual' ? (
          <MonitorSmartphone size={24} strokeWidth={1.5} className="text-text-muted" aria-hidden />
        ) : (
          <span className="flex size-8 items-center justify-center rounded-full bg-gold/60 text-sm font-semibold text-text" aria-hidden>
            {station.badge}
          </span>
        )}
        <CardLabel>{station.name}</CardLabel>
      </div>
      <p className="mt-2 text-base font-bold text-text tabular">{formatMoney(station.amount)}</p>
      <p className="mt-1 text-xs text-text-muted">
        {station.orderCount} {station.orderCount === 1 ? 'order' : 'orders'}
      </p>
      {station.byMethod.length > 0 ? (
        <p className="mt-3 text-xs text-text-muted tabular">
          {station.byMethod.map((m) => `${methodLabels[m.key]} ${formatMoney(m.amount)}`).join(' · ')}
        </p>
      ) : null}
    </Card>
  )
}

function DashboardSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading dashboard">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))]">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-26 rounded" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-[repeat(auto-fit,minmax(19rem,1fr))]">
        <Skeleton className="h-44 rounded" />
        <Skeleton className="h-44 rounded" />
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-[repeat(auto-fit,minmax(19rem,1fr))]">
        <Skeleton className="h-28 rounded" />
        <Skeleton className="h-28 rounded" />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(12rem,1fr))]">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-32 rounded" />
        ))}
      </div>
    </div>
  )
}

export function Dashboard() {
  const { data, isFetching, isError, dataUpdatedAt, refetch } = useDashboardSummary()
  const updatedLabel = useRelativeTime(new Date(dataUpdatedAt))
  const isLoading = isFetching
  const refresh = () => void refetch()

  const { data: user } = useCurrentUser()
  return (
    <div className="w-full">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-[clamp(1.125rem,1rem+0.5vw,1.25rem)] font-bold text-text">Hi{user ? ` ${user.name.split(' ')[0]}` : ''}!</h1>
          <p className="mt-1 text-sm text-text-muted">
            {dateFormatter.format(atBakery())} · {!data ? 'Loading…' : isLoading ? 'Updating…' : `Updated ${updatedLabel}`}
          </p>
        </div>
        <button
          type="button"
          onClick={refresh}
          disabled={isLoading}
          aria-label="Refresh"
          className="flex size-11 shrink-0 items-center justify-center rounded-full text-text transition-colors duration-150 active:bg-black/10 disabled:pointer-events-none disabled:opacity-50 lg:size-10 lg:hover:bg-black/5"
        >
          <RotateCw size={20} strokeWidth={1.75} className={cn(isLoading && data && 'animate-spin')} />
        </button>
      </div>

      <div className="mt-6 flex h-14 items-center gap-3 rounded bg-surface px-3">
        <ListFilter size={18} className="text-text-faint" aria-hidden />
        <span className="rounded-full bg-bg px-3 py-1.5 text-xs font-medium text-text">Store</span>
      </div>

      <div className="mt-4">
        {isError && !data ? (
          <Card className="flex flex-col items-center py-12 text-center">
            <p className="text-sm font-medium text-text">Couldn't load today's numbers</p>
            <p className="mt-1 text-sm text-text-muted">Check your connection and try again.</p>
            <Button variant="secondary" className="mt-4" onClick={refresh}>
              Try again
            </Button>
          </Card>
        ) : !data ? (
          <DashboardSkeleton />
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))]">
              <StatTile label="Total Sales" value={formatMoney(data.totalSales)} />
              <StatTile label="Orders" value={String(data.orderCount)} />
              <StatTile label="Tips" value={formatMoney(data.tips)} />
              <StatTile
                label="Collected"
                value={formatMoney(data.collected)}
                sub={`${data.paymentCount} ${data.paymentCount === 1 ? 'payment' : 'payments'}`}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-[repeat(auto-fit,minmax(19rem,1fr))]">
              <BreakdownCard label="Channel" rows={data.channels} labels={channelLabels} />
              <BreakdownCard label="Payments" rows={data.payments} labels={paymentLabels} />
            </div>

            <section aria-labelledby="fulfillment-heading">
              <h2 id="fulfillment-heading" className="pt-2 pb-3 text-xs font-medium tracking-widest text-text-muted uppercase">
                Fulfillment
              </h2>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-[repeat(auto-fit,minmax(19rem,1fr))]">
                <FulfillmentCard icon={ShoppingBag} label="To-Go" {...data.toGo} />
                <FulfillmentCard icon={CalendarDays} label="Future" {...data.future} />
              </div>
            </section>

            <section aria-labelledby="stations-heading">
              <h2 id="stations-heading" className="pt-2 pb-3 text-xs font-medium tracking-widest text-text-muted uppercase">
                Stations
              </h2>
              {data.stations.length === 0 ? (
                <Card className="py-6 text-center text-sm text-text-muted">No in-store sales yet today.</Card>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(12rem,1fr))]">
                  {data.stations.map((station) => (
                    <StationCard key={station.id} station={station} />
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  )
}
