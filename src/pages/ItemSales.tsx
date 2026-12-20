import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Image as ImageIcon } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { DateRangeForm, FilterChips } from '@/components/orders/OrderControls'
import { ItemizedView } from '@/components/production/ItemizedView'
import { LoadError } from '@/components/reports/pieces'
import { ReportPage } from '@/components/reports/ReportPage'
import { ReportTable, type ReportColumn } from '@/components/reports/ReportTable'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/money'
import { bakeryDay, validDay } from '@/lib/time'
import { useOverlayParam } from '@/lib/useOverlayParam'
import { useTableParams } from '@/lib/useTableParams'
import { useUpdateParams } from '@/lib/useUpdateParams'
import { reportsService } from '@/services/reportsService'
import type { ItemSalesColumn, ItemSalesRow } from '@/types/reports'

const SORT_KEYS: ItemSalesColumn[] = ['sales', 'quantity', 'name']
const quantity = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })

function Photo({ url }: { url: string | null }) {
  return url ? (
    <img src={url} alt="" loading="lazy" className="size-12 rounded object-cover" />
  ) : (
    <span className="flex size-12 items-center justify-center rounded bg-border-subtle">
      <ImageIcon size={22} strokeWidth={1.5} className="text-text-faint" aria-hidden />
    </span>
  )
}

/** The item's name as a button that covers its whole row. */
const ItemButton = ({ row, onOpen }: { row: ItemSalesRow; onOpen: (key: string) => void }) => (
  <button type="button" onClick={() => onOpen(row.id)} className="text-left font-medium break-words after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent">
    {row.custom ? <span className="block text-[13px] font-normal text-text/70">Custom Item</span> : null}
    {row.name}
  </button>
)

/**
 * Reports → Sales → Item Sales: what each item brought in, this month at first, highest first. An item opens its itemized view (?item=…).
 * ?from=…&to=…&store=…&sort=-quantity&page=2&rows=50
 */
export function ItemSales() {
  const [params] = useSearchParams()
  const update = useUpdateParams()
  const table = useTableParams(SORT_KEYS)
  const itemized = useOverlayParam('item', 'option[')
  const to = validDay(params.get('to')) ?? bakeryDay()
  const from = validDay(params.get('from')) ?? `${to.slice(0, 8)}01`
  const store = (params.get('store') ?? '').split(',').filter(Boolean)

  const query = { from, to, store, sort: table.sort, page: table.page, pageSize: table.pageSize }
  const { data, isError, error, refetch, isRefetching, isPlaceholderData } = useQuery({
    queryKey: ['orders', 'item-sales', query],
    queryFn: () => reportsService.itemSales(query),
    placeholderData: keepPreviousData,
  })

  const columns: ReportColumn<ItemSalesRow, ItemSalesColumn>[] = [
    { key: 'photo', label: '', plain: true, width: 'w-16', cell: (r) => <div className="py-1.5 pl-2"><Photo url={r.imageUrl} /></div> },
    { key: 'quantity', label: 'Qty', right: true, width: 'w-32', cell: (r) => quantity.format(r.quantity) },
    { key: 'name', label: 'Item', wrap: true, cell: (r) => <ItemButton row={r} onOpen={itemized.open} /> },
    { key: 'sales', label: 'Sales', right: true, width: 'w-40', cell: (r) => <strong className="font-bold">{formatMoney(r.sales)}</strong> },
  ]

  return (
    <ReportPage
      title="Item Sales Report"
      subtitle="A high-level summary of item sales for the selected date range. Click on any item to see an itemized view with variant details and filter options."
    >
      <div className="mt-6">
        <DateRangeForm key={`${from}-${to}`} from={from} to={to} onSearch={(f, t) => update({ from: f, to: t, page: null })} noun="item sales" filled />
      </div>
      <div className="mt-6">
        <FilterChips filters={{ type: [], fulfillment: [], store, status: [] }} keys={['store']} onChange={(_key, stores) => update({ store: stores.join(','), page: null })} />
      </div>

      {data ? (
        // Dimmed while other dates or stores load, so the old figures aren't mistaken for the new ones.
        <div className={cn('transition-opacity duration-150', isPlaceholderData && 'opacity-50')} aria-busy={isPlaceholderData}>
          <ReportTable
            title="Summary"
            columns={columns}
            data={data}
            {...table}
            striped
            phoneRow={(r) => (
              <div className="flex items-center gap-3">
                <Photo url={r.imageUrl} />
                <div className="min-w-0 flex-1">
                  <ItemButton row={r} onOpen={itemized.open} />
                  <p className="tabular mt-0.5 text-sm text-text/70">Qty {quantity.format(r.quantity)}</p>
                </div>
                <p className="tabular font-bold">{formatMoney(r.sales)}</p>
              </div>
            )}
            excel={{
              filename: `item-sales-${from}-to-${to}.xlsx`,
              sheet: async () => ({
                name: 'Item Sales',
                columns: [
                  { header: 'Qty', width: 10 },
                  { header: 'Item', width: 44 },
                  { header: 'Sales', width: 14 },
                ],
                rows: (await reportsService.allItemSales({ from, to, store, sort: table.sort })).items.map((r) => [r.quantity, r.custom ? `Custom Item: ${r.name}` : r.name, { money: r.sales / 100 }]),
              }),
            }}
          />
        </div>
      ) : isError ? (
        <LoadError what="item sales" error={error} onRetry={() => refetch()} retrying={isRefetching} />
      ) : (
        <div className="mt-8" aria-busy="true" aria-label="Loading item sales">
          <Skeleton className="h-7 w-32" />
          <Skeleton className="mt-4 h-[32rem] rounded" />
        </div>
      )}

      {itemized.value ? (
        <ItemizedView
          key={itemized.value}
          source="sales"
          itemKey={itemized.value}
          name={data?.items.find((row) => row.id === itemized.value)?.name}
          from={from}
          to={to}
          store={store}
          onClose={itemized.close}
        />
      ) : null}
    </ReportPage>
  )
}
