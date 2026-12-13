import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { DateRangeForm, FilterChips } from '@/components/orders/OrderControls'
import { caption, LoadError } from '@/components/reports/pieces'
import { ReportPage } from '@/components/reports/ReportPage'
import { iconButton, Tip } from '@/components/ui/DetailSection'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/money'
import { addDays, bakeryDay, validDay } from '@/lib/time'
import { useUpdateParams } from '@/lib/useUpdateParams'
import { downloadBlob, toXlsx } from '@/lib/xlsx'
import { reportsService } from '@/services/reportsService'
import type { SalesTaxFigures } from '@/types/reports'

const COLUMNS: { key: keyof SalesTaxFigures; label: string }[] = [
  { key: 'applicableSales', label: 'Applicable Sales' },
  { key: 'collected', label: 'Taxes Collected' },
  { key: 'refunded', label: 'Taxes Refunded' },
  { key: 'net', label: 'Net Taxes' },
]
const percent = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 3 })

/** Reports → Sales → Sales Tax: tax on the orders due in the range (the past week at first), per rate. ?from=…&to=…&store=… */
export function SalesTax() {
  const [params] = useSearchParams()
  const update = useUpdateParams()
  const [failed, setFailed] = useState(false)
  const to = validDay(params.get('to')) ?? bakeryDay()
  const from = validDay(params.get('from')) ?? addDays(to, -7)
  const store = (params.get('store') ?? '').split(',').filter(Boolean)
  const { data, isError, error, refetch, isRefetching, isPlaceholderData } = useQuery({
    queryKey: ['orders', 'sales-tax', from, to, store],
    queryFn: () => reportsService.salesTax({ from, to, store }),
    placeholderData: keepPreviousData,
  })
  const rows = data
    ? [...data.rates.map((r) => ({ ...r, label: `${r.name} (${percent.format(r.rate)})`, isTotal: false })), { ...data.total, id: 'total', label: 'Total', isTotal: true }]
    : []

  function saveExcel() {
    try {
      const sheet = toXlsx({
        name: 'Sales Tax',
        columns: [{ header: 'Tax Rate Or Flat Fee', width: 24 }, ...COLUMNS.map((c) => ({ header: c.label, width: 18 }))],
        rows: rows.map((r) => [r.label, ...COLUMNS.map((c) => ({ money: r[c.key] / 100 }))]),
      })
      downloadBlob(`sales-tax-${from}-to-${to}.xlsx`, sheet)
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }

  return (
    <ReportPage title="Sales Tax Report" subtitle="Taxes collected on orders fulfilled between the selected dates.">
      <div className="mt-6">
        <DateRangeForm key={`${from}-${to}`} from={from} to={to} onSearch={(f, t) => update({ from: f, to: t })} noun="sales tax" filled />
      </div>
      <div className="mt-6">
        <FilterChips filters={{ type: [], fulfillment: [], store, status: [] }} keys={['store']} onChange={(_key, stores) => update({ store: stores.join(',') })} />
      </div>

      {data ? (
        <section aria-label="Tax details" className={cn('mt-8 transition-opacity duration-150', isPlaceholderData && 'opacity-50')} aria-busy={isPlaceholderData}>
          <div className="flex min-h-11 items-center justify-between pr-2">
            <h2 className="text-xl font-bold text-text">Tax details</h2>
            <Tip label="Download as Excel">
              <button type="button" aria-label="Download tax details as Excel" disabled={isPlaceholderData} onClick={saveExcel} className={cn(iconButton, 'disabled:opacity-40')}>
                <Download size={22} strokeWidth={1.75} />
              </button>
            </Tip>
          </div>
          {failed ? (
            <p role="alert" className="mb-2 text-sm text-danger">
              Couldn't download the file. Try again.
            </p>
          ) : null}
          <div className="overflow-hidden rounded border border-border">
            <table className="hidden w-full text-left text-[15px] text-text md:table">
              <thead className="border-b border-border">
                <tr className="h-[62px]">
                  <th scope="col" className="px-4 font-medium">
                    Tax Rate Or Flat Fee
                  </th>
                  {COLUMNS.map((c) => (
                    <th key={c.key} scope="col" className="px-4 text-right font-medium">
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className={cn('h-[58px] border-b border-border transition-colors duration-150 last:border-0 lg:hover:bg-black/5', r.isTotal && 'font-bold')}>
                    <th scope="row" className={cn('px-4', r.isTotal ? 'font-bold' : 'font-normal')}>
                      {r.label}
                    </th>
                    {COLUMNS.map((c) => (
                      <td key={c.key} className="tabular px-4 text-right">
                        {formatMoney(r[c.key])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="md:hidden">
              {rows.map((r) => (
                <li key={r.id} className="border-b border-border px-4 py-3 text-[15px] text-text last:border-0">
                  <p className="font-bold">{r.label}</p>
                  <dl className="mt-1.5 space-y-1">
                    {COLUMNS.map((c) => (
                      <div key={c.key} className="flex justify-between gap-3">
                        <dt className={cn('self-center', caption)}>{c.label}</dt>
                        <dd className={cn('tabular', r.isTotal && 'font-bold')}>{formatMoney(r[c.key])}</dd>
                      </div>
                    ))}
                  </dl>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : isError ? (
        <LoadError what="sales tax" error={error} onRetry={() => refetch()} retrying={isRefetching} />
      ) : (
        <div className="mt-8" aria-busy="true" aria-label="Loading sales tax">
          <Skeleton className="h-7 w-32" />
          <Skeleton className="mt-4 h-60 rounded" />
        </div>
      )}
    </ReportPage>
  )
}
