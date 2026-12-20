import * as Tooltip from '@radix-ui/react-tooltip'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Banknote, CreditCard, Earth, Gift, ReceiptText, Wallet } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { PageFooter } from '@/components/layout/PageFooter'
import { DateRangeForm, FilterChip, FilterChips } from '@/components/orders/OrderControls'
import { useOrderFilterOptions } from '@/components/orders/useOrders'
import { PaymentCardBadge } from '@/components/reports/PaymentCardBadge'
import { caption, LoadError, StaffBadge, Timestamp } from '@/components/reports/pieces'
import { ReportTable, type ReportColumn } from '@/components/reports/ReportTable'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/money'
import { CARD_NAMES, showMoment } from '@/lib/reportFormat'
import { addDays, bakeryDay, validDay } from '@/lib/time'
import { useTableParams } from '@/lib/useTableParams'
import { useUpdateParams } from '@/lib/useUpdateParams'
import { reportsService } from '@/services/reportsService'
import type { LedgerColumn, LedgerMethod, LedgerReport, LedgerTransaction } from '@/types/reports'

const TILE_LABELS: Record<LedgerMethod, string> = { card: 'Card', cash: 'Cash', gift_card: 'Gift Card', check: 'Check', other: 'Other' }
const METHODS = {
  online: { label: 'Online', icon: Earth },
  card: { label: 'Terminal', icon: CreditCard },
  cash: { label: 'Cash', icon: Banknote },
  gift_card: { label: 'Gift Card', icon: Gift },
  check: { label: 'Check', icon: ReceiptText },
  other: { label: 'Other', icon: Wallet },
}
const methodOf = (t: LedgerTransaction) => METHODS[t.online ? 'online' : t.method]

const Method = ({ transaction }: { transaction: LedgerTransaction }) => {
  const { label, icon: Icon } = methodOf(transaction)
  return (
    <span className="inline-flex items-center gap-2 align-middle">
      <Icon size={20} strokeWidth={1.75} className="shrink-0 text-text-muted" aria-hidden />
      {label}
    </span>
  )
}

const OrderLink = ({ transaction }: { transaction: LedgerTransaction }) => (
  <Link
    to={`/orders/${encodeURIComponent(transaction.orderId)}`}
    aria-label={`View order #${transaction.orderNumber}`}
    className="inline-flex min-h-11 items-center rounded text-accent underline-offset-4 active:opacity-70 lg:hover:underline"
  >
    View
  </Link>
)

const COLUMNS: ReportColumn<LedgerTransaction, LedgerColumn>[] = [
  { key: 'at', label: 'Timestamp', right: true, cell: (t) => <Timestamp at={t.at} /> },
  { key: 'gross', label: 'Amount (Gross)', right: true, cell: (t) => formatMoney(t.gross) },
  { key: 'fee', label: 'Fee', right: true, cell: (t) => formatMoney(t.fee) },
  { key: 'net', label: 'Net', right: true, cell: (t) => <strong className="font-bold">{formatMoney(t.net)}</strong> },
  { key: 'method', label: 'Method', plain: true, cell: (t) => <Method transaction={t} /> },
  { key: 'card', label: 'Card', plain: true, cell: (t) => (t.card ? <PaymentCardBadge card={t.card} /> : '—') },
  { key: 'staff', label: 'Staff', plain: true, cell: (t) => (t.staff ? <StaffBadge name={t.staff} /> : '—') },
  { key: 'station', label: 'POS', plain: true, cell: (t) => t.station ?? '—' },
  { key: 'order', label: 'Order', plain: true, cell: (t) => <OrderLink transaction={t} /> },
]
const SORT_KEYS: LedgerColumn[] = ['at', 'gross', 'fee', 'net']

/**
 * Reports → Payments → Transactions: every payment taken, yesterday and today at first.
 * ?from=…&to=…&store=…&station=…&sort=gross&page=2&rows=50
 */
export function Transactions() {
  const [params] = useSearchParams()
  const update = useUpdateParams()
  const table = useTableParams(SORT_KEYS)
  const { data: options } = useOrderFilterOptions()
  const to = validDay(params.get('to')) ?? bakeryDay()
  const from = validDay(params.get('from')) ?? addDays(to, -1)
  const store = (params.get('store') ?? '').split(',').filter(Boolean)
  const station = (params.get('station') ?? '').split(',').filter(Boolean)

  const query = { from, to, store, station, sort: table.sort, page: table.page, pageSize: table.pageSize }
  const { data, isError, error, refetch, isRefetching, isPlaceholderData } = useQuery({
    // Under 'orders', so a new payment refreshes it too.
    queryKey: ['orders', 'transactions-report', query],
    queryFn: () => reportsService.transactions(query),
    placeholderData: keepPreviousData,
  })

  return (
    <Tooltip.Provider delayDuration={300}>
      <div className="w-full">
        <h1 className="text-[clamp(1.75rem,1.5rem+0.8vw,2.125rem)] leading-tight font-bold text-text">Transaction Report</h1>
        <p className="mt-2 text-base text-text-muted lg:text-xl">Payment ledger transactions for the selected date range.</p>

        <div className="mt-6">
          <DateRangeForm key={`${from}-${to}`} from={from} to={to} onSearch={(f, t) => update({ from: f, to: t, page: null })} noun="transactions" filled />
        </div>
        <div className="mt-6">
          <FilterChips
            filters={{ type: [], fulfillment: [], store, status: [] }}
            keys={['store']}
            onChange={(_key, stores) => update({ store: stores.join(','), page: null })}
          >
            <FilterChip label="Pos" options={options?.stations ?? []} selected={station} onChange={(stations) => update({ station: stations.join(','), page: null })} />
          </FilterChips>
        </div>

        {data ? (
          // Dimmed while other dates or filters load, so the old figures aren't mistaken for the new ones.
          <div className={cn('transition-opacity duration-150', isPlaceholderData && 'opacity-50')} aria-busy={isPlaceholderData}>
            <Totals report={data} />
            <ReportTable
              title="Transactions"
              hideTitle
              wide
              striped
              columns={COLUMNS}
              data={data}
              {...table}
              phoneRow={(t) => (
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1.5">
                    <p className={caption}>{showMoment(t.at)}</p>
                    <p className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                      <Method transaction={t} />
                      {t.card ? <PaymentCardBadge card={t.card} /> : null}
                    </p>
                    {t.staff || t.station ? <p className="text-sm text-text/70">{[t.staff, t.station].filter(Boolean).join(' · ')}</p> : null}
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="tabular font-bold">{formatMoney(t.net)}</p>
                    <p className={cn('tabular mt-0.5', caption)}>
                      Gross {formatMoney(t.gross)}
                      <br />
                      Fee {formatMoney(t.fee)}
                    </p>
                    <OrderLink transaction={t} />
                  </div>
                </div>
              )}
              excel={{
                filename: `transactions-${from}-to-${to}.xlsx`,
                sheet: async () => ({
                  name: 'Transactions',
                  columns: [
                    { header: 'Timestamp', width: 24 },
                    { header: 'Amount (Gross)', width: 16 },
                    { header: 'Fee', width: 10 },
                    { header: 'Net', width: 14 },
                    { header: 'Method', width: 12 },
                    { header: 'Card', width: 24 },
                    { header: 'Staff', width: 20 },
                    { header: 'POS', width: 14 },
                    { header: 'Order', width: 10 },
                  ],
                  rows: (await reportsService.allTransactions({ from, to, store, station, sort: table.sort })).items.map((t) => [
                    showMoment(t.at),
                    { money: t.gross / 100 },
                    { money: t.fee / 100 },
                    { money: t.net / 100 },
                    methodOf(t).label,
                    t.card ? `${CARD_NAMES[t.card.brand]} ${t.card.last4}` : '',
                    t.staff ?? '',
                    t.station ?? '',
                    `#${t.orderNumber}`,
                  ]),
                }),
              }}
            />
          </div>
        ) : isError ? (
          <LoadError what="transactions" error={error} onRetry={() => refetch()} retrying={isRefetching} />
        ) : (
          <div className="mt-4 space-y-3" aria-busy="true" aria-label="Loading transactions">
            <Skeleton className="h-[104px] rounded" />
            <div className="grid grid-cols-3 gap-2">
              <Skeleton className="h-[100px] rounded" />
              <Skeleton className="h-[100px] rounded" />
              <Skeleton className="h-[100px] rounded" />
            </div>
            <Skeleton className="h-96 rounded" />
          </div>
        )}

        <PageFooter />
      </div>
    </Tooltip.Provider>
  )
}

/** The whole range: everything together, then per payment method, each with its number of payments in the corner. */
function Totals({ report }: { report: LedgerReport }) {
  return (
    <dl className="mt-4 flex flex-wrap gap-2">
      <Tile label="Total" amount={report.totalAmount} count={report.total} className="mb-1 w-full" large />
      {report.byMethod.map((m) => (
        <Tile key={m.key} label={TILE_LABELS[m.key]} amount={m.amount} count={m.count} className="min-w-32 flex-1" />
      ))}
    </dl>
  )
}

function Tile({ label, amount, count, className, large }: { label: string; amount: number; count: number; className?: string; large?: boolean }) {
  return (
    <div className={cn('relative flex flex-col-reverse rounded bg-surface px-2 pt-8 pb-5 text-center', className)}>
      <dt className="mt-1 text-[13px] tracking-wider text-text/70 uppercase">{label}</dt>
      <dd>
        <span className={cn('tabular font-bold text-text', large ? 'text-xl sm:text-2xl' : 'text-lg sm:text-xl')}>{formatMoney(amount)}</span>
        <span className={cn('tabular absolute top-2 right-2.5', caption)}>
          {count}
          <span className="sr-only"> {count === 1 ? 'payment' : 'payments'}</span>
        </span>
      </dd>
    </div>
  )
}
