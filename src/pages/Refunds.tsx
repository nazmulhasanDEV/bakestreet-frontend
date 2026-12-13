import * as Tooltip from '@radix-ui/react-tooltip'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Eye } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { PageFooter } from '@/components/layout/PageFooter'
import { DateRangeForm, FilterChips } from '@/components/orders/OrderControls'
import { caption, LoadError, StaffBadge, Timestamp } from '@/components/reports/pieces'
import { ReportTable, type ReportColumn } from '@/components/reports/ReportTable'
import { iconButton, Tip } from '@/components/ui/DetailSection'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/money'
import { showMoment } from '@/lib/reportFormat'
import { addDays, bakeryDay, validDay } from '@/lib/time'
import { useTableParams } from '@/lib/useTableParams'
import { useUpdateParams } from '@/lib/useUpdateParams'
import { reportsService } from '@/services/reportsService'
import { REFUND_REASON_NAMES } from '@/types/orders'
import type { RefundRow } from '@/types/reports'

/** "Mistake." or "Other. Coffee was cold" */
const reasonText = (r: RefundRow) => `${REFUND_REASON_NAMES[r.reason]}.${r.note ? ` ${r.note}` : ''}`

const OrderLink = ({ refund }: { refund: RefundRow }) => (
  <Tip label="View order">
    <Link to={`/orders/${encodeURIComponent(refund.orderId)}`} aria-label={`View order #${refund.orderNumber}`} className={cn(iconButton, 'lg:size-10')}>
      <Eye size={22} strokeWidth={1.75} />
    </Link>
  </Tip>
)

const COLUMNS: ReportColumn<RefundRow, never>[] = [
  { key: 'at', label: 'Timestamp', plain: true, right: true, width: 'w-32 lg:w-40', cell: (r) => <Timestamp at={r.at} /> },
  { key: 'amount', label: 'Amount', plain: true, right: true, width: 'w-28 lg:w-36', cell: (r) => formatMoney(r.amount) },
  { key: 'by', label: 'By', plain: true, width: 'w-16 lg:w-24', cell: (r) => <StaffBadge name={r.by} /> },
  { key: 'reason', label: 'Reason', plain: true, wrap: true, cell: reasonText },
  { key: 'customer', label: 'Customer', plain: true, wrap: true, width: 'w-[22%]', cell: (r) => r.customerName },
  { key: 'order', label: 'Order', plain: true, width: 'w-16 lg:w-32', cell: (r) => <OrderLink refund={r} /> },
]

/** Reports → Payments → Refunds: money given back, the past week at first, oldest first. ?from=…&to=…&store=…&page=2&rows=50 */
export function Refunds() {
  const [params] = useSearchParams()
  const update = useUpdateParams()
  const { page, pageSize, onPage, onPageSize } = useTableParams(['at'])
  const to = validDay(params.get('to')) ?? bakeryDay()
  const from = validDay(params.get('from')) ?? addDays(to, -7)
  const store = (params.get('store') ?? '').split(',').filter(Boolean)

  const query = { from, to, store, page, pageSize }
  const { data, isError, error, refetch, isRefetching, isPlaceholderData } = useQuery({
    // Under 'orders', so a new refund refreshes it too.
    queryKey: ['orders', 'refunds-report', query],
    queryFn: () => reportsService.refunds(query),
    placeholderData: keepPreviousData,
  })

  return (
    <Tooltip.Provider delayDuration={300}>
      <div className="w-full">
        <h1 className="text-[clamp(1.75rem,1.5rem+0.8vw,2.125rem)] leading-tight font-bold text-text">Refunds Report</h1>
        <p className="mt-2 text-base text-text-muted lg:text-xl">Refunds issued over a given time period</p>

        <div className="mt-6">
          <DateRangeForm key={`${from}-${to}`} from={from} to={to} onSearch={(f, t) => update({ from: f, to: t, page: null })} noun="refunds" filled />
        </div>
        <div className="mt-6">
          <FilterChips
            filters={{ type: [], fulfillment: [], store, status: [] }}
            keys={['store']}
            onChange={(_key, stores) => update({ store: stores.join(','), page: null })}
          />
        </div>

        {data ? (
          // Dimmed while other dates or stores load, so the old figures aren't mistaken for the new ones.
          <div className={cn('transition-opacity duration-150', isPlaceholderData && 'opacity-50')} aria-busy={isPlaceholderData}>
            <dl className="mt-4 grid grid-cols-2 gap-3 sm:gap-4">
              {[
                { label: 'Total', value: formatMoney(data.totalAmount) },
                { label: 'Refunds', value: data.total },
              ].map((figure) => (
                <div key={figure.label} className="flex flex-col-reverse justify-center rounded bg-border-subtle px-2 py-6 text-center">
                  <dt className="mt-1 text-[13px] tracking-wider text-text/70 uppercase">{figure.label}</dt>
                  <dd className="tabular text-lg font-bold text-text sm:text-xl">{figure.value}</dd>
                </div>
              ))}
            </dl>
            <ReportTable
              title="Refunds"
              hideTitle
              columns={COLUMNS}
              data={data}
              pageSize={pageSize}
              onPage={onPage}
              onPageSize={onPageSize}
              phoneRow={(r) => (
                <div className="flex items-center gap-3">
                  <StaffBadge name={r.by} />
                  <div className="min-w-0 flex-1">
                    <p className="break-words">{reasonText(r)}</p>
                    {r.customerName ? <p className="mt-0.5 text-sm break-words text-text/70">{r.customerName}</p> : null}
                    <p className={cn('mt-0.5', caption)}>{showMoment(r.at)}</p>
                  </div>
                  <p className="tabular font-medium">{formatMoney(r.amount)}</p>
                  <div className="-mr-2">
                    <OrderLink refund={r} />
                  </div>
                </div>
              )}
              excel={{
                filename: `refunds-${from}-to-${to}.xlsx`,
                sheet: async () => ({
                  name: 'Refunds',
                  columns: [
                    { header: 'Timestamp', width: 24 },
                    { header: 'Amount', width: 12 },
                    { header: 'By', width: 20 },
                    { header: 'Reason', width: 44 },
                    { header: 'Customer', width: 24 },
                    { header: 'Order', width: 10 },
                  ],
                  rows: (await reportsService.allRefunds({ from, to, store })).items.map((r) => [
                    showMoment(r.at),
                    { money: r.amount / 100 },
                    r.by,
                    reasonText(r),
                    r.customerName ?? '',
                    `#${r.orderNumber}`,
                  ]),
                }),
              }}
            />
          </div>
        ) : isError ? (
          <LoadError what="refunds" error={error} onRetry={() => refetch()} retrying={isRefetching} />
        ) : (
          <div className="mt-4" aria-busy="true" aria-label="Loading refunds">
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <Skeleton className="h-[104px] rounded" />
              <Skeleton className="h-[104px] rounded" />
            </div>
            <Skeleton className="mt-10 h-96 rounded" />
          </div>
        )}

        <PageFooter />
      </div>
    </Tooltip.Provider>
  )
}
