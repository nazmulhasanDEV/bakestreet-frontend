import { useRef, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ArrowDown, ArrowUp, ExternalLink, ListFilter, Loader2, Download, X } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { FilterChip } from '@/components/catalog/FilterChip'
import { NothingFound } from '@/components/orders/OrderResults'
import { Button } from '@/components/ui/Button'
import { iconButton, Tip } from '@/components/ui/DetailSection'
import { ModalSheet } from '@/components/ui/ModalSheet'
import { Skeleton } from '@/components/ui/Skeleton'
import { TablePager } from '@/components/ui/TablePager'
import { cn } from '@/lib/cn'
import { titleCase } from '@/lib/titleCase'
import { useUpdateParams } from '@/lib/useUpdateParams'
import { downloadBlob, toXlsx } from '@/lib/xlsx'
import { ApiError } from '@/services/http'
import { productionService, type ItemSource } from '@/services/productionService'
import type { ProductionColumn, ProductionLine } from '@/types/production'

const shortDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })
const barButton =
  'flex size-11 shrink-0 items-center justify-center rounded-full transition-colors duration-150 active:bg-white/20 disabled:opacity-50 lg:hover:enabled:bg-white/10'

interface ItemizedViewProps {
  itemKey: string
  /** Known already when opened from the list. */
  name?: string
  from: string
  to: string
  store: string[]
  /** 'production': what has to be made. 'sales': what was sold (Reports → Item Sales). */
  source?: ItemSource
  onClose: () => void
}

/**
 * Planner → Production (or Reports → Item Sales) → an item: a modal with every order line of it in the same dates and stores, with its size, flavor…
 * The picked filters live in the address (?option[size]=…).
 */
export function ItemizedView({ itemKey, name, from, to, store, source = 'production', onClose }: ItemizedViewProps) {
  const [params] = useSearchParams()
  const update = useUpdateParams()
  const [sort, setSort] = useState('name')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(100)
  const [download, setDownload] = useState<'idle' | 'busy' | 'failed'>('idle')
  const top = useRef<HTMLDivElement>(null)

  const options: Record<string, string> = {}
  for (const [param, value] of params) {
    const column = /^option\[(.+)\]$/.exec(param)?.[1]
    if (column && value) options[column] = value
  }
  const filters = { key: itemKey, from, to, store, options, sort }
  const query = { ...filters, page, pageSize }
  const { data, isError, error, refetch, isRefetching, isPlaceholderData } = useQuery({
    // Under 'orders', so editing an order refreshes it too.
    queryKey: ['orders', source, 'item', query],
    queryFn: () => productionService.item(query, source),
    placeholderData: keepPreviousData,
  })

  const title = titleCase(data?.name ?? name ?? 'Item')
  const dates = [...new Set([from, to])].map((d) => shortDay.format(new Date(`${d}T00:00`))).join(' - ')
  const columns = data?.columns ?? []
  const chips = columns.filter((c) => c.values)
  const refused = error instanceof ApiError && (error.status === 400 || error.status === 404)

  function changeSort(column: string) {
    setSort(sort === column ? `-${column}` : column)
    setPage(1)
  }
  function goToPage(next: number) {
    setPage(next)
    top.current?.scrollTo({ top: 0 })
  }

  async function saveExcel() {
    setDownload('busy')
    try {
      const all = await productionService.fullItem(filters, source)
      const sheet = toXlsx({
        name: 'Itemized',
        columns: [
          { header: 'Quantity', width: 10 },
          { header: 'Item Name', width: 36 },
          ...all.columns.map((c) => ({ header: columnLabel(c), width: 28 })),
          { header: 'Order', width: 10 },
        ],
        rows: all.items.map((line) => [line.quantity, line.name, ...all.columns.map((c) => line.options[c.key] ?? null), line.orderNumber]),
      })
      const slug = all.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
      downloadBlob(`${source}-${slug || 'item'}-${from}-to-${to}.xlsx`, sheet)
      setDownload('idle')
    } catch {
      setDownload('failed')
    }
  }

  // A custom cake has nine options: they need a wide screen to sit side by side.
  const wide = columns.length > 3

  const sortButton = (column: string, label: string, right = false) => {
    const active = sort === column || sort === `-${column}`
    const Arrow = sort === `-${column}` ? ArrowDown : ArrowUp
    const arrow = <Arrow size={18} aria-hidden className={cn('shrink-0 text-text-muted transition-opacity duration-150', !active && 'opacity-0 lg:group-hover:opacity-50')} />
    return (
      <button type="button" onClick={() => changeSort(column)} className={cn('group inline-flex min-h-11 items-center gap-1.5 font-medium', right ? 'text-right' : 'text-left')}>
        {right && active ? arrow : null}
        {label}
        {right ? null : arrow}
      </button>
    )
  }
  const header = (column: string, label: string, right = false) => (
    <th
      key={column}
      scope="col"
      aria-sort={sort === column ? 'ascending' : sort === `-${column}` ? 'descending' : undefined}
      className={cn('font-medium', right ? cn('pr-[22px] pl-2 text-right', wide ? 'w-32' : 'w-36') : 'pr-4')}
    >
      {sortButton(column, label, right)}
    </th>
  )
  return (
    <ModalSheet title={`${title}, itemized`} onClose={onClose} fitContent className="bg-surface md:max-w-[1200px]">
      <header className="relative z-10 flex min-h-14 shrink-0 items-center gap-2 bg-accent py-1 pr-1 pl-4 text-white shadow-md sm:pr-3 sm:pl-6 lg:min-h-16">
        <p className="min-w-0 flex-1 text-base font-bold break-words lg:text-lg">
          {title}
          {data ? ` (${data.quantity})` : ''} | {dates}
        </p>
        <Tip label="Download as Excel">
          <button type="button" aria-label="Download as Excel" disabled={!data || data.total === 0 || download === 'busy'} onClick={saveExcel} className={barButton}>
            {download === 'busy' ? <Loader2 size={22} className="animate-spin" /> : <Download size={24} />}
          </button>
        </Tip>
        <Tip label="Close">
          <button type="button" aria-label="Close" onClick={onClose} className={barButton}>
            <X size={24} />
          </button>
        </Tip>
      </header>

      <div ref={top} className="min-h-0 flex-1 overflow-y-auto px-4 pt-6 pb-8">
        {download === 'failed' ? (
          <p role="alert" className="mb-4 text-sm text-danger">
            Couldn't download the file. Try again.
          </p>
        ) : null}
        {data ? (
          <>
            {chips.length > 0 ? (
              <div className="mb-5 flex items-center gap-3 pl-2" role="group" aria-label="Filters">
                <ListFilter size={20} className="shrink-0 text-text-faint" aria-hidden />
                <div className="-my-1 flex min-w-0 flex-1 gap-3 overflow-x-auto py-1">
                  {chips.map((c) => (
                    <FilterChip
                      key={c.key}
                      label={columnLabel(c)}
                      options={c.values!.map((value) => ({ value, label: titleCase(value) }))}
                      selected={options[c.key] ? [options[c.key]!] : []}
                      onChange={([value]) => {
                        update({ [`option[${c.key}]`]: value ?? null })
                        setPage(1)
                      }}
                    />
                  ))}
                </div>
              </div>
            ) : null}

            {data.items.length === 0 ? (
              <NothingFound hint={Object.keys(options).length > 0} />
            ) : (
              <div className={cn('overflow-hidden rounded border border-border transition-opacity duration-150', isPlaceholderData && 'opacity-50')} aria-busy={isPlaceholderData}>
                <table className={cn('hidden w-full table-fixed text-left text-text', wide ? 'text-sm xl:table' : 'text-[15px] md:table')}>
                  <thead className="border-b border-border bg-border-subtle">
                    <tr className="h-[60px]">
                      {header('quantity', `Quantity (${data.filteredQuantity})`, true)}
                      {header('name', 'Item Name')}
                      {columns.map((c) => header(`option[${c.key}]`, columnLabel(c)))}
                      <th scope="col" className="w-14">
                        <span className="sr-only">Open order</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((line) => (
                      <tr key={line.id} className="h-[62px] border-b border-border-subtle transition-colors duration-150 last:border-0 odd:bg-bg/50 lg:hover:bg-black/5">
                        <td className="tabular pr-[22px] text-right">{line.quantity}</td>
                        <td className="py-2 pr-4 break-words">{line.name}</td>
                        {columns.map((c) => (
                          <td key={c.key} className="py-2 pr-4 break-words">
                            {line.options[c.key]}
                          </td>
                        ))}
                        <td>
                          <OpenOrder line={line} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* The same rows where the columns don't fit side by side. */}
                <div className={wide ? 'xl:hidden' : 'md:hidden'}>
                  <div className="flex flex-wrap items-center gap-x-5 border-b border-border bg-border-subtle px-4 py-1 text-sm text-text" role="group" aria-label="Sort by">
                    {sortButton('quantity', `Quantity (${data.filteredQuantity})`)}
                    {sortButton('name', 'Item Name')}
                  </div>
                  <ul>
                    {data.items.map((line) => (
                      <li key={line.id} className="flex items-start gap-3 border-b border-border-subtle py-3 pr-1 pl-4 text-[15px] text-text last:border-0 odd:bg-bg/50">
                        <p className="tabular min-w-6 font-medium">{line.quantity}</p>
                        <div className="min-w-0 flex-1 break-words">
                          <p>{line.name}</p>
                          {columns.map((c) =>
                            line.options[c.key] ? (
                              <p key={c.key} className="mt-0.5 text-sm text-text-muted">
                                {columnLabel(c)}: <span className="text-text">{line.options[c.key]}</span>
                              </p>
                            ) : null,
                          )}
                        </div>
                        <OpenOrder line={line} />
                      </li>
                    ))}
                  </ul>
                </div>

                <TablePager
                  page={data.page}
                  pageSize={pageSize}
                  rows={data.items.length}
                  total={data.total}
                  onPage={goToPage}
                  onPageSize={(n) => {
                    setPageSize(n)
                    setPage(1)
                  }}
                />
              </div>
            )}
          </>
        ) : isError ? (
          <div role="alert" className="flex flex-col items-center px-6 py-16 text-center">
            <p className="text-sm font-medium text-text">Couldn't load this item</p>
            <p className="mt-1 text-sm text-text-muted">{refused ? error.message : 'Check your connection and try again.'}</p>
            {refused ? null : (
              <Button variant="secondary" className="mt-4" onClick={() => refetch()} disabled={isRefetching}>
                Try again
              </Button>
            )}
          </div>
        ) : (
          <div aria-busy="true" aria-label="Loading item">
            <div className="mb-5 flex gap-3">
              <Skeleton className="h-8 w-16 rounded-full" />
              <Skeleton className="h-8 w-16 rounded-full" />
            </div>
            <div className="space-y-px">
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} className="h-14 rounded-none" />
              ))}
            </div>
          </div>
        )}
      </div>
    </ModalSheet>
  )
}

/** "SIZE" → "Size", "DIETARY-OPTIONS-" → "Dietary Options" */
const columnLabel = (column: ProductionColumn) => titleCase(column.label.replace(/-+/g, ' ').trim(), true)

/** Opens the order in a new tab, so the list stays where it is. */
function OpenOrder({ line }: { line: ProductionLine }) {
  return (
    <Tip label={`Open order #${line.orderNumber}`}>
      <Link
        to={`/orders/${line.orderId}`}
        target="_blank"
        rel="noopener"
        aria-label={`Open order ${line.orderNumber} in a new tab`}
        className={cn(iconButton, 'mx-auto shrink-0')}
      >
        <ExternalLink size={20} strokeWidth={1.75} />
      </Link>
    </Tip>
  )
}
