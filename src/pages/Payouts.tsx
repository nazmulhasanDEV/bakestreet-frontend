import * as Tooltip from '@radix-ui/react-tooltip'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { PageFooter } from '@/components/layout/PageFooter'
import { DateRangeForm } from '@/components/orders/OrderControls'
import { caption, LoadError, Timestamp } from '@/components/reports/pieces'
import { ReportTable, type ReportColumn } from '@/components/reports/ReportTable'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/money'
import { showDay, showMoment } from '@/lib/reportFormat'
import { addDays, bakeryDay, validDay } from '@/lib/time'
import { useTableParams } from '@/lib/useTableParams'
import { useUpdateParams } from '@/lib/useUpdateParams'
import { reportsService } from '@/services/reportsService'
import type { Payout, PayoutColumn, PayoutStatus, PayoutTransaction, PayoutTransactionColumn } from '@/types/reports'

const STATUS: Record<PayoutStatus, { label: string; className: string }> = {
  paid: { label: 'paid', className: 'bg-success text-white' },
  in_transit: { label: 'in transit', className: 'bg-info-tint text-info' },
}

const StatusPill = ({ status }: { status: PayoutStatus }) => (
  <span className={cn('inline-flex h-6 items-center rounded-full px-2.5 text-[13px] whitespace-nowrap', STATUS[status].className)}>{STATUS[status].label}</span>
)

const PAYOUT_COLUMNS: ReportColumn<Payout, PayoutColumn>[] = [
  { key: 'date', label: 'Payout Date', right: true, width: 'w-36 lg:w-44', cell: (p) => showDay(p.date) },
  { key: 'amount', label: 'Amount', right: true, width: 'w-36 lg:w-44', cell: (p) => formatMoney(p.amount) },
  { key: 'status', label: 'Status', width: 'w-32 lg:w-44', cell: (p) => <StatusPill status={p.status} /> },
  // Always the day after the payout, so it sorts the same.
  { key: 'availableOn', label: 'Available On', noPhoneSort: true, cell: (p) => showDay(p.availableOn) },
]
const TRANSACTION_COLUMNS: ReportColumn<PayoutTransaction, PayoutTransactionColumn>[] = [
  { key: 'at', label: 'Timestamp', right: true, width: 'w-36 lg:w-44', cell: (t) => <Timestamp at={t.at} /> },
  { key: 'gross', label: 'Gross Amount', right: true, width: 'w-40 lg:w-44', cell: (t) => formatMoney(t.gross) },
  { key: 'fee', label: 'Fee', right: true, width: 'w-28 lg:w-44', cell: (t) => formatMoney(t.fee) },
  { key: 'net', label: 'Net Amount', right: true, width: 'w-40 lg:w-44', cell: (t) => formatMoney(t.net) },
]
const PAYOUT_KEYS: PayoutColumn[] = ['date', 'amount', 'status', 'availableOn']
const TRANSACTION_KEYS: PayoutTransactionColumn[] = ['at', 'gross', 'fee', 'net']

/**
 * Reports → Payments → Payouts: the card money sent to the bakery's bank (the past week at first), and on request
 * every transaction in it. All of it lives in the address: ?from=…&to=…&sort=amount&page=2&rows=50&details=1&tsort=…
 */
export function Payouts() {
  const [params] = useSearchParams()
  const update = useUpdateParams()
  const table = useTableParams(PAYOUT_KEYS)
  const to = validDay(params.get('to')) ?? bakeryDay()
  const from = validDay(params.get('from')) ?? addDays(to, -7)
  const details = params.get('details') === '1'

  const query = { from, to, sort: table.sort, page: table.page, pageSize: table.pageSize }
  const { data, isError, error, refetch, isRefetching, isPlaceholderData } = useQuery({
    queryKey: ['orders', 'payouts', query],
    queryFn: () => reportsService.payouts(query),
    placeholderData: keepPreviousData,
  })

  return (
    <Tooltip.Provider delayDuration={300}>
      <div className="w-full">
        <h1 className="text-[clamp(1.75rem,1.5rem+0.8vw,2.125rem)] leading-tight font-bold text-text">Payouts Report</h1>
        <p className="mt-2 text-base text-text-muted lg:text-xl">Your payments are aggregated and the payouts are sent on a 2-day rolling basis.</p>

        <div className="mt-6">
          <DateRangeForm
            key={`${from}-${to}`}
            from={from}
            to={to}
            onSearch={(f, t) => update({ from: f, to: t, page: null, tpage: null })}
            noun="payouts"
            filled
          />
        </div>

        {data ? (
          <>
            {/* Dimmed while other dates load, so the old figures aren't mistaken for the new ones. */}
            <div className={cn('transition-opacity duration-150', isPlaceholderData && 'opacity-50')} aria-busy={isPlaceholderData}>
              <dl className="mt-6 grid grid-cols-2 gap-3 sm:gap-4">
                {[
                  { label: 'Total Amount', value: formatMoney(data.totalAmount) },
                  { label: 'Payouts', value: data.total },
                ].map((figure) => (
                  <div key={figure.label} className="flex flex-col-reverse justify-center rounded bg-border-subtle px-2 py-8 text-center">
                    <dt className="mt-1 text-[13px] tracking-wider text-text/70 uppercase">{figure.label}</dt>
                    <dd className="tabular text-lg font-bold text-text sm:text-xl">{figure.value}</dd>
                  </div>
                ))}
              </dl>
              <ReportTable
                title="Payouts"
                columns={PAYOUT_COLUMNS}
                data={data}
                {...table}
                phoneRow={(payout) => (
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p>{showDay(payout.date)}</p>
                      <p className={cn('mt-1', caption)}>Available on {showDay(payout.availableOn)}</p>
                    </div>
                    <div className="text-right">
                      <p className="tabular mb-1 font-medium">{formatMoney(payout.amount)}</p>
                      <StatusPill status={payout.status} />
                    </div>
                  </div>
                )}
                excel={{
                  filename: `payouts-${from}-to-${to}.xlsx`,
                  sheet: async () => ({
                    name: 'Payouts',
                    columns: [
                      { header: 'Payout Date', width: 16 },
                      { header: 'Amount', width: 14 },
                      { header: 'Status', width: 12 },
                      { header: 'Available On', width: 16 },
                    ],
                    rows: (await reportsService.allPayouts({ from, to, sort: table.sort })).items.map((p) => [
                      showDay(p.date),
                      { money: p.amount / 100 },
                      STATUS[p.status].label,
                      showDay(p.availableOn),
                    ]),
                  }),
                }}
              />
            </div>
            {details ? (
              <Transactions from={from} to={to} />
            ) : (
              <button
                type="button"
                onClick={() => update({ details: '1' })}
                disabled={data.total === 0}
                className="mt-8 flex min-h-11 w-full items-center justify-center rounded border border-text-faint px-4 text-[15px] font-medium tracking-wide text-text-muted uppercase transition-colors duration-150 active:bg-black/10 disabled:opacity-50 lg:hover:enabled:bg-black/5"
              >
                Get detailed report
              </button>
            )}
          </>
        ) : isError ? (
          <LoadError what="payouts" error={error} onRetry={() => refetch()} retrying={isRefetching} />
        ) : (
          <div className="mt-6" aria-busy="true" aria-label="Loading payouts">
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <Skeleton className="h-[120px] rounded" />
              <Skeleton className="h-[120px] rounded" />
            </div>
            <Skeleton className="mt-10 h-80 rounded" />
          </div>
        )}

        <PageFooter />
      </div>
    </Tooltip.Provider>
  )
}

/** "Get detailed report": the card payments and refunds those payouts are made of. */
function Transactions({ from, to }: { from: string; to: string }) {
  const table = useTableParams(TRANSACTION_KEYS, 't')
  const query = { from, to, sort: table.sort, page: table.page, pageSize: table.pageSize }
  const { data, isError, error, refetch, isRefetching, isPlaceholderData } = useQuery({
    queryKey: ['orders', 'payout-transactions', query],
    queryFn: () => reportsService.payoutTransactions(query),
    placeholderData: keepPreviousData,
  })

  if (!data) {
    if (isError) return <LoadError what="transactions" error={error} onRetry={() => refetch()} retrying={isRefetching} />
    return (
      <div className="mt-8" aria-busy="true" aria-label="Loading transactions">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="mt-4 h-80 rounded" />
      </div>
    )
  }
  return (
    <div className={cn('transition-opacity duration-150', isPlaceholderData && 'opacity-50')} aria-busy={isPlaceholderData}>
      <ReportTable
        title="Transactions"
        columns={TRANSACTION_COLUMNS}
        data={data}
        {...table}
        phoneRow={(t) => (
          <div className="flex items-center justify-between gap-3">
            <Timestamp at={t.at} />
            <div className="text-right">
              <p className="tabular font-medium">{formatMoney(t.net)}</p>
              <p className={cn('tabular mt-0.5', caption)}>
                Gross {formatMoney(t.gross)} · Fee {formatMoney(t.fee)}
              </p>
            </div>
          </div>
        )}
        excel={{
          filename: `payout-transactions-${from}-to-${to}.xlsx`,
          sheet: async () => ({
            name: 'Transactions',
            columns: [
              { header: 'Timestamp', width: 24 },
              { header: 'Gross Amount', width: 14 },
              { header: 'Fee', width: 10 },
              { header: 'Net Amount', width: 14 },
            ],
            rows: (await reportsService.allPayoutTransactions({ from, to, sort: table.sort })).items.map((t) => [
              showMoment(t.at),
              { money: t.gross / 100 },
              { money: t.fee / 100 },
              { money: t.net / 100 },
            ]),
          }),
        }}
      />
    </div>
  )
}
