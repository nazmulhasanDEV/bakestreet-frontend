import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, Copy, Download, EllipsisVertical, Image as ImageIcon, ListFilter, Loader2, Pencil, Search, X } from 'lucide-react'
import { AddItemDialog, type ItemFormMode } from '@/components/catalog/AddItemDialog'
import { FilterChip } from '@/components/catalog/FilterChip'
import { Button } from '@/components/ui/Button'
import { NoResults } from '@/components/ui/NoResults'
import { Skeleton } from '@/components/ui/Skeleton'
import { UnderlineTabs } from '@/components/ui/UnderlineTabs'
import { cn } from '@/lib/cn'
import { downloadBlob, toXlsx } from '@/lib/xlsx'
import { formatMoney } from '@/lib/money'
import { catalogListService } from '@/services/catalogListService'
import { ApiError } from '@/services/http'
import type { CatalogItemStatus, CatalogListItem, CatalogListQuery, SalesChannel } from '@/types/catalog'

const shortDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })
const dayOf = (iso: string) => shortDay.format(new Date(`${iso}T12:00:00`))

function priceText(i: CatalogListItem) {
  return i.priceMin === i.priceMax ? formatMoney(i.priceMin) : `${formatMoney(i.priceMin)} - ${formatMoney(i.priceMax)}`
}

/** "> Unavailable Nov 24, Nov 25, Dec 23 +1" (first three days, then a count). */
function unavailableText(dates: string[]) {
  const shown = dates.slice(0, 3).map(dayOf).join(', ')
  return `Unavailable ${shown}${dates.length > 3 ? ` +${dates.length - 3}` : ''}`
}

const FILTER_KEYS = [
  { key: 'category', label: 'Category', option: 'categories' },
  { key: 'channel', label: 'Channel', option: 'channels' },
  { key: 'field', label: 'Field', option: 'fields' },
  { key: 'salesTax', label: 'SalesTax', option: 'salesTax' },
] as const

const TABS: { value: CatalogItemStatus; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'draft', label: 'Draft' },
]

const checkbox = 'size-[18px] cursor-pointer accent-accent'

/** Item photo with the status dot (green = active, grey = draft). */
function Thumb({ item }: { item: CatalogListItem }) {
  return (
    <span className="relative block size-15 shrink-0">
      {item.imageUrl ? (
        <img src={item.imageUrl} alt="" loading="lazy" className="size-full rounded-sm object-cover" />
      ) : (
        <span className="flex size-full items-center justify-center rounded-sm bg-border-subtle">
          <ImageIcon size={24} className="text-text-faint" strokeWidth={1.5} aria-hidden />
        </span>
      )}
      <span
        className={cn('absolute -right-0.5 -bottom-0.5 size-3 rounded-full ring-2 ring-surface', item.status === 'active' ? 'bg-success' : 'bg-text-faint')}
        aria-hidden
      />
    </span>
  )
}

function NameBlock({ item }: { item: CatalogListItem }) {
  return (
    <div className="min-w-0">
      <p className="text-[15px] text-text">{item.name}</p>
      <p className="text-sm text-text-muted tabular">{priceText(item)}</p>
      <p className="text-sm text-text-muted">&gt; {item.leadTimeHours} hours lead time</p>
      {item.unavailableDates.length ? <p className="text-sm text-text-muted">&gt; {unavailableText(item.unavailableDates)}</p> : null}
      {item.availableFrom ? <p className="text-sm text-text-muted">&gt; {dayOf(item.availableFrom)} onwards</p> : null}
    </div>
  )
}

const Lines = ({ values, className }: { values: string[]; className?: string }) =>
  values.length ? (
    <ul className={cn('space-y-1 text-xs text-text', className)}>
      {values.map((v) => (
        <li key={v}>{v}</li>
      ))}
    </ul>
  ) : null

function Channels({ channels }: { channels: SalesChannel[] }) {
  return (
    <ul className="flex flex-col items-start gap-2" aria-label="Channels">
      {channels.map((c) => (
        <li key={c} className="rounded-full bg-border-subtle px-2 py-0.5 text-xs text-text">
          {c}
        </li>
      ))}
    </ul>
  )
}

function ActionMenu({ name, onDuplicate, onEdit }: { name: string; onDuplicate: () => void; onEdit: () => void }) {
  const item = 'flex min-h-14 cursor-pointer items-center gap-3 px-5 text-base text-text outline-none data-[highlighted]:bg-black/5'
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        aria-label={`Actions for ${name}`}
        className="flex size-11 items-center justify-center rounded-full text-text-muted transition-colors duration-150 active:bg-black/10 data-[state=open]:bg-black/5 lg:size-9 lg:hover:bg-black/5 lg:hover:text-text"
      >
        <EllipsisVertical size={20} />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={4} collisionPadding={{ top: 8, right: 8, left: 8, bottom: 80 }} className="z-[60] min-w-72 rounded bg-surface py-2 shadow-lg">
          <DropdownMenu.Item onSelect={onDuplicate} className={item}>
            <Copy size={20} className="text-text-muted" aria-hidden />
            Duplicate
          </DropdownMenu.Item>
          <DropdownMenu.Item onSelect={onEdit} className={item}>
            <Pencil size={20} className="text-text-muted" aria-hidden />
            Edit
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

function useDebounced<T>(value: T, ms = 300) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value), ms)
    return () => window.clearTimeout(id)
  }, [value, ms])
  return debounced
}

/** /catalog: every item, filterable, 100 per page. Tab, search, filters and page live in the URL. */
export function Catalog() {
  const [params, setParams] = useSearchParams()
  const status: CatalogItemStatus = params.get('tab') === 'draft' ? 'draft' : 'active'
  const page = Math.max(1, Number(params.get('page')) || 1)
  const filters = {
    category: params.getAll('category'),
    channel: params.getAll('channel'),
    field: params.getAll('field'),
    salesTax: params.getAll('salesTax'),
  }

  // The search box updates the URL once typing pauses.
  const [searchText, setSearchText] = useState(params.get('q') ?? '')
  const q = useDebounced(searchText.trim())
  // Only a change in the typed search touches the URL (setParams changes identity whenever the URL does).
  const appliedQ = useRef(q)
  useEffect(() => {
    if (q === appliedQ.current) return
    appliedQ.current = q
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (q) next.set('q', q)
        else next.delete('q')
        next.delete('page')
        return next
      },
      { replace: true },
    )
  }, [q, setParams])

  const query: CatalogListQuery = {
    status,
    q: params.get('q') ?? '',
    categories: filters.category,
    channels: filters.channel as SalesChannel[],
    fields: filters.field,
    salesTax: filters.salesTax,
    page,
  }
  const queryKey = ['catalog-list', JSON.stringify(query)]
  const list = useQuery({ queryKey, queryFn: () => catalogListService.list(query), placeholderData: keepPreviousData })
  const filterOptions = useQuery({ queryKey: ['catalog-list', 'filters'], queryFn: catalogListService.filters, staleTime: 5 * 60_000 })

  // Selection is per result set: changing the tab, search or filters clears it.
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const selectionKey = JSON.stringify({ ...query, page: undefined })
  const [selectionFor, setSelectionFor] = useState(selectionKey)
  if (selectionFor !== selectionKey) {
    setSelectionFor(selectionKey)
    setSelected(new Set())
  }

  /** The Add Item modal: new, or ⋮ → Edit. */
  const [form, setForm] = useState<ItemFormMode | null>(null)
  const [saved, setSaved] = useState<{ item: CatalogListItem; edited: boolean } | null>(null)
  const queryClient = useQueryClient()
  // ⋮ → Duplicate adds the copy at once ("… (Copy)") and shows it, like a newly added item.
  const duplicate = useMutation({
    mutationFn: (item: CatalogListItem) => catalogListService.duplicate(item.id),
    onMutate: () => setSaved(null),
    onSuccess: ({ item }) => {
      for (const k of [['catalog-list'], ['catalog'], ['dev']]) void queryClient.invalidateQueries({ queryKey: k })
      showSaved(item, false)
    },
  })

  /** After a save: a note, and a new item (or copy) is shown in its tab, found by name; an edit stays put. */
  function showSaved(item: CatalogListItem, edited: boolean) {
    setSaved({ item, edited })
    if (edited) return
    setSearchText(item.name)
    appliedQ.current = item.name
    update((n) => {
      for (const { key } of FILTER_KEYS) n.delete(key)
      n.set('q', item.name)
      n.delete('page')
      if (item.status === 'draft') n.set('tab', 'draft')
      else n.delete('tab')
    })
  }
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState<string | null>(null)

  function update(change: (next: URLSearchParams) => void, replace = false) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        change(next)
        return next
      },
      { replace },
    )
  }

  function setFilter(key: (typeof FILTER_KEYS)[number]['key'], values: string[]) {
    update((n) => {
      n.delete(key)
      for (const v of values) n.append(key, v)
      n.delete('page')
    })
  }

  const anyFilter = Object.values(filters).some((v) => v.length > 0) || Boolean(query.q)
  function clearAll() {
    setSearchText('')
    appliedQ.current = ''
    update((n) => {
      for (const { key } of FILTER_KEYS) n.delete(key)
      n.delete('q')
      n.delete('page')
    })
  }

  async function exportExcel() {
    setExporting(true)
    setExportError(null)
    try {
      const { rows } = await catalogListService.export(query)
      const sheet = toXlsx({
        name: status === 'draft' ? 'Draft items' : 'Active items',
        columns: [
          { header: 'Product ID', width: 22 },
          { header: 'Title', width: 36 },
          { header: 'Description', width: 60 },
          { header: 'Category', width: 30 },
          { header: 'Price', width: 12 },
          { header: 'URL', width: 60 },
          { header: 'Status', width: 10 },
        ],
        rows: rows.map((r) => [
          r.id,
          r.title,
          r.description,
          r.categories.join(', '),
          { money: r.price / 100 },
          r.url ? { link: r.url } : null,
          r.status === 'active' ? 'Active' : 'Draft',
        ]),
      })
      downloadBlob(`catalog-${status}-${new Date().toISOString().slice(0, 10)}.xlsx`, sheet)
    } catch {
      setExportError("Couldn't download the catalog. Try again.")
    } finally {
      setExporting(false)
    }
  }

  const data = list.data
  const items = useMemo(() => data?.items ?? [], [data])
  const total = data?.total ?? 0
  const from = total ? (page - 1) * (data?.pageSize ?? 100) + 1 : 0
  const to = Math.min(total, page * (data?.pageSize ?? 100))
  const lastPage = Math.max(1, Math.ceil(total / (data?.pageSize ?? 100)))
  const pageIds = items.map((i) => i.id)
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => selected.has(id))
  const someOnPage = pageIds.some((id) => selected.has(id))

  function toggle(id: string) {
    setSelected((s) => {
      const next = new Set(s)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function togglePage() {
    setSelected((s) => {
      const next = new Set(s)
      for (const id of pageIds) {
        if (allOnPage) next.delete(id)
        else next.add(id)
      }
      return next
    })
  }

  const pager = (
    <div className="flex items-center gap-1">
      {selected.size > 0 ? <span className="mr-auto pl-1 text-sm text-text">{selected.size} selected</span> : null}
      <span className="ml-auto text-sm text-text tabular" aria-live="polite">
        {total ? `${from}–${to} of ${total}` : '0 of 0'}
      </span>
      <button
        type="button"
        onClick={() => update((n) => n.set('page', String(page - 1)))}
        disabled={page <= 1}
        aria-label="Previous page"
        className="ml-3 flex size-11 items-center justify-center rounded-full text-text transition-colors duration-150 active:bg-black/10 disabled:text-text-faint lg:size-9 lg:hover:enabled:bg-black/5"
      >
        <ChevronLeft size={20} />
      </button>
      <button
        type="button"
        onClick={() => update((n) => n.set('page', String(page + 1)))}
        disabled={page >= lastPage}
        aria-label="Next page"
        className="flex size-11 items-center justify-center rounded-full text-text transition-colors duration-150 active:bg-black/10 disabled:text-text-faint lg:size-9 lg:hover:enabled:bg-black/5"
      >
        <ChevronRight size={20} />
      </button>
    </div>
  )

  let body
  if (list.isError && !data) {
    body = (
      <div role="alert" className="flex flex-col items-center px-6 py-14 text-center">
        <p className="text-sm font-medium text-text">Couldn&apos;t load the catalog</p>
        <p className="mt-1 text-sm text-text-muted">Check your connection and try again.</p>
        <Button variant="secondary" className="mt-4" onClick={() => list.refetch()}>
          Try again
        </Button>
      </div>
    )
  } else if (!data) {
    body = (
      <div aria-busy="true" aria-label="Loading catalog" className="divide-y divide-border-subtle">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="flex items-center gap-4 px-4 py-5">
            <Skeleton className="size-15 rounded-sm" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-3 w-32" />
            </div>
          </div>
        ))}
      </div>
    )
  } else if (items.length === 0) {
    body = (
      <NoResults
        title={anyFilter ? 'No items match these filters' : status === 'draft' ? 'No draft items' : 'No items yet'}
        hint={anyFilter ? 'Try another name or remove a filter.' : status === 'draft' ? 'Items you haven’t published yet show up here.' : 'Items you add show up here.'}
        action={
          anyFilter ? (
            <Button variant="secondary" onClick={clearAll}>
              Clear filters
            </Button>
          ) : undefined
        }
      />
    )
  } else {
    body = (
      <>
        {/* Desktop: the table. */}
        <table className="hidden w-full text-left lg:table">
          <thead className="bg-border-subtle text-sm text-text">
            <tr>
              <th scope="col" className="w-14 py-4 pl-4">
                <input
                  type="checkbox"
                  checked={allOnPage}
                  ref={(el) => {
                    if (el) el.indeterminate = someOnPage && !allOnPage
                  }}
                  onChange={togglePage}
                  aria-label="Select all items on this page"
                  className={checkbox}
                />
              </th>
              <th scope="col" className="w-20 py-4 font-medium">
                Image
              </th>
              <th scope="col" className="py-4 font-medium">
                Item Name
              </th>
              <th scope="col" className="w-40 py-4 font-medium">
                Category
              </th>
              <th scope="col" className="w-36 py-4 font-medium">
                Field
              </th>
              <th scope="col" className="w-24 py-4 font-medium">
                Channel
              </th>
              <th scope="col" className="w-20 py-4 pr-4 font-medium">
                Action
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {items.map((item) => (
              <tr key={item.id} className={cn('transition-colors duration-150', selected.has(item.id) ? 'bg-accent-tint/50' : 'lg:hover:bg-bg')}>
                <td className="py-4 pl-4 align-middle">
                  <input type="checkbox" checked={selected.has(item.id)} onChange={() => toggle(item.id)} aria-label={`Select ${item.name}`} className={checkbox} />
                </td>
                <td className="py-4 align-middle">
                  <Thumb item={item} />
                </td>
                <td className="py-4 pr-6 align-middle">
                  <NameBlock item={item} />
                </td>
                <td className="py-4 pr-4 align-middle">
                  <Lines values={item.categories.map((c) => c.name)} />
                </td>
                <td className="py-4 pr-4 align-middle">
                  <Lines values={item.fields} />
                </td>
                <td className="py-4 align-middle">
                  <Channels channels={item.channels} />
                </td>
                <td className="py-4 pr-4 align-middle">
                  <ActionMenu name={item.name} onDuplicate={() => duplicate.mutate(item)} onEdit={() => setForm({ kind: 'edit', id: item.id })} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Phones and tablets: cards. */}
        <ul className="divide-y divide-border-subtle lg:hidden" aria-label="Items">
          {items.map((item) => (
            <li key={item.id} className={cn('flex gap-3 px-4 py-4', selected.has(item.id) && 'bg-accent-tint/50')}>
              <input type="checkbox" checked={selected.has(item.id)} onChange={() => toggle(item.id)} aria-label={`Select ${item.name}`} className={cn(checkbox, 'mt-5 shrink-0')} />
              <Thumb item={item} />
              <div className="min-w-0 flex-1 space-y-2">
                <NameBlock item={item} />
                {item.categories.length || item.fields.length ? (
                  <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
                    {item.categories.length ? (
                      <>
                        <dt className="text-text-muted">Category</dt>
                        <dd className="text-text">{item.categories.map((c) => c.name).join(', ')}</dd>
                      </>
                    ) : null}
                    {item.fields.length ? (
                      <>
                        <dt className="text-text-muted">Field</dt>
                        <dd className="text-text">{item.fields.join(', ')}</dd>
                      </>
                    ) : null}
                  </dl>
                ) : null}
                <div className="flex gap-2">
                  {item.channels.map((c) => (
                    <span key={c} className="rounded-full bg-border-subtle px-2 py-0.5 text-xs text-text">
                      {c}
                    </span>
                  ))}
                </div>
              </div>
              <div className="-mr-2 shrink-0">
                <ActionMenu name={item.name} onDuplicate={() => duplicate.mutate(item)} onEdit={() => setForm({ kind: 'edit', id: item.id })} />
              </div>
            </li>
          ))}
        </ul>
      </>
    )
  }

  return (
    <>
      <div className="w-full space-y-4">
        <header className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-[clamp(1.5rem,1.3rem+0.8vw,2rem)] font-bold text-text">Catalog</h1>
            <p className="mt-2 text-[15px] text-text-muted">Browse &amp; manage your catalog across all channels</p>
          </div>
          <button
            type="button"
            onClick={() => setForm({ kind: 'add' })}
            className="flex h-11 shrink-0 items-center rounded bg-accent px-4 text-sm font-medium tracking-wide text-white uppercase shadow-md transition-colors duration-150 active:bg-accent-hover lg:h-12 lg:hover:bg-accent-hover"
          >
            Add item
          </button>
        </header>

        {duplicate.isPending ? (
          <p role="status" className="flex min-h-11 items-center gap-2 rounded bg-info-tint px-4 py-2 text-sm text-text">
            <Loader2 size={16} className="animate-spin text-text-muted" aria-hidden />
            Duplicating <strong className="font-medium">{duplicate.variables.name}</strong>…
          </p>
        ) : duplicate.isError ? (
          <p role="alert" className="flex items-center justify-between gap-3 rounded bg-danger-tint px-4 py-2 text-sm text-danger">
            <span>
              Couldn&apos;t duplicate <strong className="font-medium">{duplicate.variables?.name}</strong>.{' '}
              {duplicate.error instanceof ApiError ? duplicate.error.message : 'Please try again.'}
            </span>
            <button
              type="button"
              onClick={() => duplicate.reset()}
              aria-label="Dismiss"
              className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-full text-danger transition-colors duration-150 active:bg-black/10 lg:size-8 lg:hover:bg-black/5"
            >
              <X size={16} />
            </button>
          </p>
        ) : saved ? (
          <p role="status" className="flex items-center justify-between gap-3 rounded bg-success-tint px-4 py-2 text-sm text-text">
            <span>
              <strong className="font-medium">{saved.item.name}</strong>{' '}
              {saved.edited ? `was updated${saved.item.status === 'draft' ? ' (it is now a draft)' : ''}.` : `was added${saved.item.status === 'draft' ? ' as a draft' : ''}.`}
            </span>
            <button
              type="button"
              onClick={() => setSaved(null)}
              aria-label="Dismiss"
              className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-full text-text-muted transition-colors duration-150 active:bg-black/10 lg:size-8 lg:hover:bg-black/5"
            >
              <X size={16} />
            </button>
          </p>
        ) : null}

        <UnderlineTabs
          tabs={TABS}
          value={status}
          onChange={(tab) =>
            update((n) => {
              if (tab === 'draft') n.set('tab', 'draft')
              else n.delete('tab')
              n.delete('page')
            })
          }
          label="Item status"
        />

        <div className="flex flex-wrap items-center gap-3 rounded bg-surface px-3 py-3">
          <ListFilter size={18} className="shrink-0 text-text-faint" aria-hidden />
          <div className="-my-1 flex min-w-0 flex-1 gap-3 overflow-x-auto py-1" role="group" aria-label="Filters">
            {FILTER_KEYS.map(({ key, label, option }) => (
              <FilterChip key={key} label={label} options={filterOptions.data?.[option]} selected={filters[key]} onChange={(v) => setFilter(key, v)} />
            ))}
          </div>
          <div className="flex w-full items-center gap-1 sm:w-auto">
            <div className="relative min-w-0 flex-1 sm:w-64 sm:flex-none">
              <Search size={20} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-text-muted" aria-hidden />
              <label htmlFor="catalog-search" className="sr-only">
                Filter by Name
              </label>
              <input
                id="catalog-search"
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Filter by Name"
                autoComplete="off"
                className="h-11 w-full rounded-full border border-border bg-surface pr-10 pl-11 text-[15px] text-text outline-none transition-colors duration-150 placeholder:text-text-faint focus:border-accent lg:hover:border-text-faint [&::-webkit-search-cancel-button]:hidden"
              />
              {searchText ? (
                <button
                  type="button"
                  onClick={() => setSearchText('')}
                  aria-label="Clear name filter"
                  className="absolute top-1/2 right-0.5 flex size-10 -translate-y-1/2 items-center justify-center rounded-full text-text-muted transition-colors duration-150 active:bg-black/10 lg:hover:bg-black/5"
                >
                  <X size={16} />
                </button>
              ) : null}
            </div>
            <button
              type="button"
              onClick={exportExcel}
              disabled={exporting || total === 0}
              aria-label="Download as Excel"
              title="Download as Excel"
              className="flex size-11 shrink-0 items-center justify-center rounded-full text-text transition-colors duration-150 active:bg-black/10 disabled:text-text-faint lg:hover:enabled:bg-black/5"
            >
              {exporting ? <Loader2 size={20} className="animate-spin" /> : <Download size={20} />}
            </button>
          </div>
        </div>
        {exportError ? (
          <p role="alert" className="rounded bg-danger-tint px-4 py-2 text-sm text-danger">
            {exportError}
          </p>
        ) : null}

        <section aria-label={`${status === 'draft' ? 'Draft' : 'Active'} items`} className="overflow-hidden rounded border border-border-subtle bg-surface">
          <div className="relative px-3 py-2">
            {pager}
            {list.isFetching && data ? <span className="absolute inset-x-0 bottom-0 h-0.5 animate-pulse bg-accent/60" aria-hidden /> : null}
          </div>
          {body}
          {items.length > 10 ? <div className="border-t border-border-subtle px-3 py-2">{pager}</div> : null}
        </section>
      </div>
      <AddItemDialog
        open={form !== null}
        onOpenChange={(open) => !open && setForm(null)}
        mode={form ?? { kind: 'add' }}
        onSaved={showSaved}
      />
    </>
  )
}
