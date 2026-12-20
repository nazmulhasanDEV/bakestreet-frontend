import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { DateRangeForm, FilterChips } from '@/components/orders/OrderControls'
import { caption, LoadError, Timestamp } from '@/components/reports/pieces'
import { ReportPage } from '@/components/reports/ReportPage'
import { ReportTable, type ReportColumn } from '@/components/reports/ReportTable'
import { SalesChart } from '@/components/reports/SalesChart'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'
import { formatDollars, formatMoney } from '@/lib/money'
import { showDay, showMoment } from '@/lib/reportFormat'
import { addDays, bakeryDay, validDay } from '@/lib/time'
import { useTableParams } from '@/lib/useTableParams'
import { useUpdateParams } from '@/lib/useUpdateParams'
import { reportsService } from '@/services/reportsService'
import type { Fulfillment, OrderFilters, OrderType } from '@/types/orders'
import type { RevenueDay, RevenueDayColumn, RevenueFigures, RevenueFilters, RevenueOrder, RevenueOrderColumn } from '@/types/reports'

const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short' })

const FIGURES: { key: keyof RevenueFigures; label: string }[] = [
  { key: 'subtotal', label: 'Subtotal' },
  { key: 'delivery', label: 'Delivery' },
  { key: 'discount', label: 'Discount' },
  { key: 'tips', label: 'Tips' },
  { key: 'tax', label: 'Sales Tax' },
  { key: 'convenienceFee', label: 'Convenience Fee' },
]
/** The same money columns in both tables. */
const figureColumns = FIGURES.map(({ key, label }) => ({ key, label, plain: true as const, right: true, cell: (r: RevenueFigures) => formatMoney(r[key]) }))
const totalColumns = [
  { key: 'total' as const, label: 'Total', right: true, cell: (r: RevenueFigures) => formatMoney(r.total) },
  { key: 'refunds' as const, label: 'Refunds', right: true, cell: (r: RevenueFigures) => formatMoney(r.refunds) },
]
const figureHeaders = [...FIGURES.map((f) => f.label), 'Total', 'Refunds'].map((header) => ({ header, width: 14 }))
const figureCells = (r: RevenueFigures) => [...FIGURES.map((f) => r[f.key]), r.total, r.refunds].map((amount) => ({ money: amount / 100 }))

const Day = ({ date }: { date: string }) => (
  <>
    <span className={cn('block tracking-wider uppercase', caption)}>{weekday.format(new Date(`${date}T00:00`))}</span>
    <span className="mt-0.5 block">{showDay(date)}</span>
  </>
)

const DAY_COLUMNS: ReportColumn<RevenueDay & { id: string }, RevenueDayColumn>[] = [
  { key: 'date', label: 'Date', cell: (d) => <div className="py-2.5"><Day date={d.date} /></div> },
  { key: 'orders', label: 'Orders', right: true, cell: (d) => d.orders },
  ...figureColumns,
  ...totalColumns,
]
const ORDER_COLUMNS: ReportColumn<RevenueOrder, RevenueOrderColumn>[] = [
  { key: 'at', label: 'Timestamp', right: true, cell: (o) => <Timestamp at={o.at} /> },
  { key: 'customer', label: 'Customer', plain: true, wrap: true, cell: (o) => o.customerName },
  ...figureColumns,
  ...totalColumns,
]
const DAY_KEYS: RevenueDayColumn[] = ['date', 'orders', 'total', 'refunds']
const ORDER_KEYS: RevenueOrderColumn[] = ['at', 'total', 'refunds']

/** Where the columns don't fit: what makes up the total, without the zeros. */
function Breakdown({ figures }: { figures: RevenueFigures }) {
  const parts = [...FIGURES.filter((f) => f.key === 'subtotal' || figures[f.key] !== 0), ...(figures.refunds > 0 ? [{ key: 'refunds' as const, label: 'Refunds' }] : [])]
  return (
    <dl className={cn('mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5', caption)}>
      {parts.map(({ key, label }) => (
        <div key={key} className="flex gap-1">
          <dt>{label}</dt>
          <dd className="tabular text-text">{formatMoney(figures[key])}</dd>
        </div>
      ))}
    </dl>
  )
}

/**
 * Reports → Sales → Revenue Recognition: orders on the day they're due, the past week at first, as a line, per day and one by one.
 * ?from=…&to=…&type=…&fulfillment=…&store=… plus each table's sorting and page (the second one's start with "o").
 */
export function RevenueRecognition() {
  const [params] = useSearchParams()
  const update = useUpdateParams()
  const table = useTableParams(DAY_KEYS)
  const to = validDay(params.get('to')) ?? bakeryDay()
  const from = validDay(params.get('from')) ?? addDays(to, -7)
  const list = (name: string) => (params.get(name) ?? '').split(',').filter(Boolean)
  const filters: OrderFilters = { type: list('type') as OrderType[], fulfillment: list('fulfillment') as Fulfillment[], store: list('store'), status: [] }
  const scope: RevenueFilters = { from, to, type: filters.type, fulfillment: filters.fulfillment, store: filters.store }

  const query = { ...scope, sort: table.sort, page: table.page, pageSize: table.pageSize }
  const { data, isError, error, refetch, isRefetching, isPlaceholderData } = useQuery({
    queryKey: ['orders', 'revenue', query],
    queryFn: () => reportsService.revenue(query),
    placeholderData: keepPreviousData,
  })

  return (
    <ReportPage
      title="Revenue Recognition Report"
      subtitle="BakeStreet follows Accrual-based Accounting, where revenue is recognized when the order is fulfilled, not when the payment is received. This aligns with Generally Accepted Accounting Principles (GAAP) and ensures that your sales, refunds, taxes & tips are recognized accurately."
    >
      <div className="mt-6">
        <DateRangeForm key={`${from}-${to}`} from={from} to={to} onSearch={(f, t) => update({ from: f, to: t, page: null, opage: null })} noun="revenue" filled />
      </div>
      <div className="mt-6">
        <FilterChips filters={filters} keys={['type', 'fulfillment', 'store']} onChange={(key, values) => update({ [key]: values.join(','), page: null, opage: null })} />
      </div>

      {data ? (
        <>
          {/* Dimmed while other dates or filters load, so the old figures aren't mistaken for the new ones. */}
          <div className={cn('transition-opacity duration-150', isPlaceholderData && 'opacity-50')} aria-busy={isPlaceholderData}>
            <SalesChart days={data.chart} />
            <ReportTable
              title="Order summary by date"
              eyebrow="Order summary by date"
              heading={`${formatDollars(data.totalAmount)} | ${data.orderCount} ${data.orderCount === 1 ? 'Order' : 'Orders'}`}
              columns={DAY_COLUMNS}
              data={{ ...data, items: data.items.map((d) => ({ ...d, id: d.date })) }}
              {...table}
              wide
              compact
              phoneRow={(d) => (
                <>
                  <div className="flex items-end justify-between gap-3">
                    <div>
                      <Day date={d.date} />
                    </div>
                    <div className="text-right">
                      <p className={caption}>
                        {d.orders} {d.orders === 1 ? 'order' : 'orders'}
                      </p>
                      <p className="tabular font-bold">{formatMoney(d.total)}</p>
                    </div>
                  </div>
                  <Breakdown figures={d} />
                </>
              )}
              excel={{
                filename: `revenue-by-date-${from}-to-${to}.xlsx`,
                sheet: async () => ({
                  name: 'Revenue by date',
                  columns: [{ header: 'Date', width: 16 }, { header: 'Orders', width: 10 }, ...figureHeaders],
                  rows: (await reportsService.allRevenueDays({ ...scope, sort: table.sort })).items.map((d) => [showDay(d.date), d.orders, ...figureCells(d)]),
                }),
              }}
            />
          </div>
          <AllOrders scope={scope} />
        </>
      ) : isError ? (
        <LoadError what="revenue" error={error} onRetry={() => refetch()} retrying={isRefetching} />
      ) : (
        <div className="mt-4" aria-busy="true" aria-label="Loading revenue">
          <Skeleton className="h-[270px] rounded" />
          <Skeleton className="mt-8 h-7 w-56" />
          <Skeleton className="mt-4 h-96 rounded" />
        </div>
      )}
    </ReportPage>
  )
}

function AllOrders({ scope }: { scope: RevenueFilters }) {
  const table = useTableParams(ORDER_KEYS, 'o')
  const query = { ...scope, sort: table.sort, page: table.page, pageSize: table.pageSize }
  const { data, isError, error, refetch, isRefetching, isPlaceholderData } = useQuery({
    queryKey: ['orders', 'revenue-orders', query],
    queryFn: () => reportsService.revenueOrders(query),
    placeholderData: keepPreviousData,
  })

  if (!data) {
    if (isError) return <LoadError what="orders" error={error} onRetry={() => refetch()} retrying={isRefetching} />
    return (
      <div className="mt-8" aria-busy="true" aria-label="Loading orders">
        <Skeleton className="h-7 w-32" />
        <Skeleton className="mt-4 h-96 rounded" />
      </div>
    )
  }
  return (
    <div className={cn('transition-opacity duration-150', isPlaceholderData && 'opacity-50')} aria-busy={isPlaceholderData}>
      <ReportTable
        title="All Orders"
        columns={ORDER_COLUMNS}
        data={data}
        {...table}
        wide
        compact
        phoneRow={(o) => (
          <>
            <div className="flex items-end justify-between gap-3">
              <div className="min-w-0">
                <p className={caption}>{showMoment(o.at)}</p>
                {o.customerName ? <p className="mt-0.5 break-words">{o.customerName}</p> : null}
              </div>
              <p className="tabular font-bold">{formatMoney(o.total)}</p>
            </div>
            <Breakdown figures={o} />
          </>
        )}
        excel={{
          filename: `revenue-orders-${scope.from}-to-${scope.to}.xlsx`,
          sheet: async () => ({
            name: 'All orders',
            columns: [{ header: 'Timestamp', width: 24 }, { header: 'Customer', width: 24 }, ...figureHeaders],
            rows: (await reportsService.allRevenueOrders({ ...scope, sort: table.sort })).items.map((o) => [showMoment(o.at), o.customerName ?? '', ...figureCells(o)]),
          }),
        }}
      />
    </div>
  )
}
