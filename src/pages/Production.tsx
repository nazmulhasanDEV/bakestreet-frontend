import { useEffect, useRef, useState } from 'react'
import * as Tooltip from '@radix-ui/react-tooltip'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ArrowDown, ArrowUp, Printer, Search, X } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { PageFooter } from '@/components/layout/PageFooter'
import { DateRangeForm, FilterChips } from '@/components/orders/OrderControls'
import { NothingFound } from '@/components/orders/OrderResults'
import { ItemizedView } from '@/components/production/ItemizedView'
import { ProductionPrintPreview } from '@/components/production/ProductionPrintPreview'
import { Button } from '@/components/ui/Button'
import { iconButton, Tip } from '@/components/ui/DetailSection'
import { Skeleton } from '@/components/ui/Skeleton'
import { TablePager } from '@/components/ui/TablePager'
import { cn } from '@/lib/cn'
import { addDays, dayKeyOf, validDay } from '@/lib/time'
import { useOverlayParam } from '@/lib/useOverlayParam'
import { useUpdateParams } from '@/lib/useUpdateParams'
import { ApiError } from '@/services/http'
import { productionService } from '@/services/productionService'
import { PRODUCTION_PAGE_SIZES, type ProductionSort, type ProductionSummaryQuery } from '@/types/production'

const SORTS: ProductionSort[] = ['name', '-name', 'quantity', '-quantity']
const DEFAULT_PAGE_SIZE = 100

/**
 * Planner → Production: how many of each item are due between two dates (the coming week at first).
 * The printer icon opens the print preview (?print=1), an item its itemized view (?item=…&option[size]=…).
 * Dates, store, name, sorting and page live in the address (?from=…&to=…&store=…&q=…&sort=-quantity&page=2&rows=50).
 */
export function Production() {
  const [params] = useSearchParams()
  const update = useUpdateParams()
  const from = validDay(params.get('from')) ?? dayKeyOf(new Date())
  const to = validDay(params.get('to')) ?? addDays(from, 7)
  const store = (params.get('store') ?? '').split(',').filter(Boolean)
  const q = params.get('q') ?? ''
  const sort = SORTS.find((s) => s === params.get('sort')) ?? 'name'
  const pageSize = PRODUCTION_PAGE_SIZES.find((n) => n === Number(params.get('rows'))) ?? DEFAULT_PAGE_SIZE
  const page = Math.max(1, Math.floor(Number(params.get('page'))) || 1)

  const preview = useOverlayParam('print')
  const itemized = useOverlayParam('item', 'option[')

  // The address follows once typing pauses; the box follows the address when something else changes it.
  const [text, setText] = useState(q)
  const sentQ = useRef(q)
  useEffect(() => {
    if (q === sentQ.current) return
    sentQ.current = q
    setText(q)
  }, [q])
  useEffect(() => {
    const value = text.trim()
    if (value === sentQ.current) return
    const id = window.setTimeout(() => {
      sentQ.current = value
      update({ q: value, page: null })
    }, 300)
    return () => window.clearTimeout(id)
  }, [text, update])

  const query: ProductionSummaryQuery = { from, to, store, q, sort, page, pageSize }
  const { data, isPending, isError, error, refetch, isRefetching, isPlaceholderData } = useQuery({
    // Under 'orders', so editing an order refreshes it too.
    queryKey: ['orders', 'production', query],
    queryFn: () => productionService.summary(query),
    placeholderData: keepPreviousData,
  })

  // Ticks stay across pages and sorting; other dates, stores or names start over.
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
  const selectionKey = JSON.stringify([from, to, store, q])
  const [selectionFor, setSelectionFor] = useState(selectionKey)
  if (selectionFor !== selectionKey) {
    setSelectionFor(selectionKey)
    setSelected(new Set())
  }
  const setTicked = (keys: string[], on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev)
      for (const key of keys) {
        if (on) next.add(key)
        else next.delete(key)
      }
      return next
    })

  const tableRef = useRef<HTMLElement>(null)
  function goToPage(next: number) {
    update({ page: next > 1 ? String(next) : null })
    tableRef.current?.scrollIntoView({ block: 'start' })
  }

  const items = data?.items ?? []
  const pageKeys = items.map((row) => row.key)
  const tickedOnPage = pageKeys.filter((key) => selected.has(key)).length
  const allTicked = items.length > 0 && tickedOnPage === items.length
  const badDates = error instanceof ApiError && error.status === 400

  function sortHeader(column: 'name' | 'quantity', label: string) {
    const active = sort.endsWith(column)
    const descending = sort === `-${column}`
    const Arrow = descending ? ArrowDown : ArrowUp
    return (
      <button
        type="button"
        onClick={() => update({ sort: active && !descending ? `-${column}` : column === 'name' ? null : column, page: null })}
        className="group inline-flex min-h-11 items-center gap-1.5 font-medium"
      >
        {column === 'quantity' && active ? <Arrow size={16} className="text-text-muted" aria-hidden /> : null}
        {label}
        {column === 'name' ? <Arrow size={18} className={cn('text-text-muted transition-opacity duration-150', !active && 'opacity-0 lg:group-hover:opacity-50')} aria-hidden /> : null}
      </button>
    )
  }
  const ariaSort = (column: 'name' | 'quantity') => (!sort.endsWith(column) ? undefined : sort.startsWith('-') ? 'descending' : 'ascending')

  return (
    <Tooltip.Provider delayDuration={300}>
      <div className="w-full">
        <h1 className="text-[clamp(1.75rem,1.5rem+0.8vw,2.125rem)] leading-tight font-bold text-text">Production Plan</h1>
        <p className="mt-2 text-base text-text-muted lg:text-[17px]">
          A high-level summary of items (with total quantity) scheduled for fulfillment within the selected date range. Click on any item to see an
          itemized view with variant details &amp; filter options.
        </p>

        <div className="mt-8">
          <DateRangeForm key={`${from}-${to}`} from={from} to={to} onSearch={(f, t) => update({ from: f, to: t, page: null })} noun="items" filled />
        </div>

        <div className="mt-8 flex flex-col gap-2 rounded bg-surface py-2 md:flex-row md:items-center md:justify-between md:px-3 md:py-3">
          <FilterChips
            filters={{ type: [], fulfillment: [], store, status: [] }}
            keys={['store']}
            onChange={(_key, stores) => update({ store: stores.join(','), page: null })}
          />
          <div className="relative mx-3 md:mx-0 md:w-[308px]">
            <Search size={20} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-text-muted" aria-hidden />
            <input
              type="search"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Filter by Name"
              aria-label="Filter by Name"
              autoComplete="off"
              className="h-11 w-full rounded-full border border-border bg-surface pr-11 pl-12 text-base text-text outline-none transition-colors duration-150 placeholder:text-text-muted focus:border-accent lg:hover:border-text-faint [&::-webkit-search-cancel-button]:hidden"
            />
            {text ? (
              <button
                type="button"
                onClick={() => setText('')}
                aria-label="Clear name filter"
                className="absolute top-0 right-0 flex size-11 items-center justify-center rounded-full text-text-muted transition-colors duration-150 active:bg-black/10 lg:hover:text-text"
              >
                <X size={16} />
              </button>
            ) : null}
          </div>
        </div>

        <section ref={tableRef} aria-labelledby="summary-heading" className="mt-10 scroll-mt-4">
          <div className="flex min-h-11 items-center justify-between pr-2">
            <h2 id="summary-heading" className="text-[17px] font-bold text-text">
              Summary
            </h2>
            <Tip label="Print summary">
              {/* Always with its dates: a link to this week's plan must still show that week later. */}
              <button type="button" aria-label="Print summary" disabled={items.length === 0} onClick={() => preview.open('1', { from, to })} className={cn(iconButton, 'disabled:opacity-40')}>
                <Printer size={22} strokeWidth={1.75} />
              </button>
            </Tip>
          </div>

          {isPending ? (
            <div className="mt-1 space-y-px" aria-busy="true" aria-label="Loading items">
              {Array.from({ length: 8 }, (_, i) => (
                <Skeleton key={i} className="h-14 rounded-none" />
              ))}
            </div>
          ) : isError && !data ? (
            <div role="alert" className="mt-1 flex flex-col items-center rounded bg-surface px-6 py-12 text-center">
              <p className="text-sm font-medium text-text">Couldn't load the production plan</p>
              <p className="mt-1 text-sm text-text-muted">{badDates ? error.message : 'Check your connection and try again.'}</p>
              {badDates ? null : (
                <Button variant="secondary" className="mt-4" onClick={() => refetch()} disabled={isRefetching}>
                  Try again
                </Button>
              )}
            </div>
          ) : items.length === 0 ? (
            <NothingFound />
          ) : (
            <div
              className={cn('mt-1 overflow-hidden rounded border border-border transition-opacity duration-150', isPlaceholderData && 'opacity-50')}
              aria-busy={isPlaceholderData}
            >
              <table className="w-full text-left text-[15px] text-text">
                <thead className="border-b border-border text-sm">
                  <tr>
                    <th scope="col" className="w-14 sm:w-[54px]">
                      <Tick label="Select all items on this page" checked={allTicked} mixed={tickedOnPage > 0 && !allTicked} onChange={(on) => setTicked(pageKeys, on)} />
                    </th>
                    <th scope="col" aria-sort={ariaSort('quantity')} className="w-20 pr-5 text-right font-medium sm:w-24">
                      {sortHeader('quantity', 'Quantity')}
                    </th>
                    <th scope="col" aria-sort={ariaSort('name')} className="pr-4 font-medium">
                      {sortHeader('name', 'Item Name')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((row) => (
                    <tr
                      key={row.key}
                      className={cn(
                        'h-14 border-b border-border-subtle transition-colors duration-150 last:border-0',
                        selected.has(row.key) ? 'bg-accent-tint/60' : 'odd:bg-surface/50 even:bg-surface lg:hover:bg-black/5',
                      )}
                    >
                      <td>
                        <Tick label={`Select ${row.name}, quantity ${row.quantity}`} checked={selected.has(row.key)} onChange={(on) => setTicked([row.key], on)} />
                      </td>
                      <td className="pr-5 text-right tabular">{row.quantity}</td>
                      <td className="pr-4">
                        <button
                          type="button"
                          aria-haspopup="dialog"
                          onClick={() => itemized.open(row.key, { from, to })}
                          className="min-h-11 w-full py-2 text-left break-words transition-colors duration-150 active:text-accent lg:hover:text-accent"
                        >
                          {row.name}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <TablePager
                page={data.page}
                pageSize={pageSize}
                rows={items.length}
                total={data.total}
                onPage={goToPage}
                onPageSize={(n) => update({ rows: n === DEFAULT_PAGE_SIZE ? null : String(n), page: null })}
              >
                {selected.size > 0 ? (
                  <p className="mr-auto pl-2" role="status">
                    {selected.size} {selected.size === 1 ? 'row' : 'rows'} selected
                  </p>
                ) : null}
              </TablePager>
            </div>
          )}
        </section>

        <PageFooter />
      </div>
      {preview.value === '1' ? <ProductionPrintPreview query={{ from, to, store, q, sort }} onClose={preview.close} /> : null}
      {itemized.value ? (
        <ItemizedView
          key={itemized.value}
          itemKey={itemized.value}
          name={items.find((row) => row.key === itemized.value)?.name}
          from={from}
          to={to}
          store={store}
          onClose={itemized.close}
        />
      ) : null}
    </Tooltip.Provider>
  )
}

/** A checkbox whose whole cell can be pressed. */
function Tick({ label, checked, mixed = false, onChange }: { label: string; checked: boolean; mixed?: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex h-14 cursor-pointer items-center justify-center">
      <input
        type="checkbox"
        checked={checked}
        ref={(el) => {
          if (el) el.indeterminate = mixed
        }}
        onChange={(e) => onChange(e.target.checked)}
        aria-label={label}
        className="size-[18px] accent-accent"
      />
    </label>
  )
}
