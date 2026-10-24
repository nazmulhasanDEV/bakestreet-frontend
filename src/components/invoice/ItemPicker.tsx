import { useEffect, useState, type ReactNode } from 'react'
import { ArrowLeft, House, Image as ImageIcon, Search, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { CategoryVariantBadges, VariantBadge } from '@/components/dev/VariantBadge'
import { NoResults } from '@/components/ui/NoResults'
import { FullScreenLayer } from '@/components/ui/FullScreenLayer'
import { Skeleton } from '@/components/ui/Skeleton'
import { useCatalogCategories, useCatalogItems } from '@/components/invoice/useCatalog'
import type { CatalogCategory, CatalogItem } from '@/types/catalog'

const grid = 'grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6'
const tile =
  'relative flex min-h-[74px] flex-col items-center justify-center rounded bg-border-subtle px-3 py-3 text-center has-[[data-variant-badges]]:pt-7 shadow-[0_1px_2px_rgb(0_0_0/0.12)] transition-colors duration-150 active:bg-border lg:hover:bg-border'

function CategoryTile({ category, onOpen }: { category: CatalogCategory; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className={tile} aria-label={`${category.name}, ${category.itemCount} ${category.itemCount === 1 ? 'item' : 'items'}`}>
      <CategoryVariantBadges categoryId={category.id} className="absolute top-1.5 right-8 left-1.5" />
      <span className="absolute top-1.5 right-2 text-[10px] text-text-muted tabular" aria-hidden>
        {category.itemCount}
      </span>
      <span className="text-[15px] leading-5 text-text uppercase">{category.name}</span>
    </button>
  )
}

/** Photo card: square image (or a placeholder) with the name underneath. */
function ItemTile({ item, onPick }: { item: CatalogItem; onPick: () => void }) {
  return (
    <button
      type="button"
      onClick={onPick}
      className="group relative flex flex-col overflow-hidden rounded bg-surface text-center shadow-[0_1px_3px_rgb(0_0_0/0.16)] transition-shadow duration-150 active:shadow-sm lg:hover:shadow-md"
    >
      <VariantBadge item={item} className="absolute top-1.5 left-1.5 z-10" />
      <span className="flex aspect-square w-full items-center justify-center bg-border-subtle">
        {item.imageUrl ? (
          <img src={item.imageUrl} alt="" loading="lazy" className="size-full object-cover transition-opacity duration-150 lg:group-hover:opacity-90" />
        ) : (
          <ImageIcon className="size-1/2 text-text-faint" strokeWidth={1.25} aria-hidden />
        )}
      </span>
      <span className="flex min-h-11 items-center justify-center px-2 py-2 text-[13px] leading-4 text-text">{item.name}</span>
    </button>
  )
}

function TileSkeletons({ count = 12, photos = false }: { count?: number; photos?: boolean }) {
  return (
    <div className={grid} aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className={photos ? 'aspect-[4/5] rounded' : 'h-[74px] rounded'} />
      ))}
    </div>
  )
}

function LoadError({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center rounded bg-surface px-6 py-12 text-center">
      <p className="text-sm font-medium text-text">Couldn't load {what}</p>
      <p className="mt-1 text-sm text-text-muted">Check your connection and try again.</p>
      <Button variant="secondary" className="mt-4" onClick={onRetry}>
        Try again
      </Button>
    </div>
  )
}

function Empty({ children }: { children: ReactNode }) {
  return <NoResults className="rounded bg-surface" title="Nothing found" hint={children} />
}

/** Search as you type, but only ask the server once typing pauses. */
function useDebounced(value: string, ms = 250) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value), ms)
    return () => window.clearTimeout(id)
  }, [value, ms])
  return debounced
}

interface ItemPickerProps {
  categoryId: string | null
  onCategoryChange: (categoryId: string | null) => void
  onClose: () => void
  /** `query` is the search the item was found with ('' when picked from a category). */
  onPick: (item: CatalogItem, query: string) => void
  /** Reopen with this search already typed in. */
  initialQuery?: string
}

/** "Pick an Item": categories → items, plus search across both. Full-screen. */
export function ItemPicker({ categoryId, onCategoryChange, onClose, onPick, initialQuery = '' }: ItemPickerProps) {
  const [query, setQuery] = useState(initialQuery)
  const q = useDebounced(query.trim())
  const searching = q.length > 0

  const categories = useCatalogCategories(searching ? q : '')
  const allCategories = useCatalogCategories('')
  const items = useCatalogItems(searching ? { q } : { categoryId: categoryId ?? undefined })
  const category = allCategories.data?.categories.find((c) => c.id === categoryId)

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !e.defaultPrevented) onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  let body: ReactNode
  if (searching) {
    const cats = categories.data?.categories ?? []
    const found = items.data?.items ?? []
    body =
      categories.isPending || items.isPending ? (
        <TileSkeletons photos />
      ) : (categories.isError && !categories.data) || (items.isError && !items.data) ? (
        <LoadError what="search results" onRetry={() => (categories.refetch(), items.refetch())} />
      ) : cats.length === 0 && found.length === 0 ? (
        <Empty>No categories or items match “{q}”.</Empty>
      ) : (
        <div className="space-y-8">
          {cats.length > 0 ? (
            <div role="group" aria-label="Matching categories" className={grid}>
              {cats.map((c) => (
                <CategoryTile
                  key={c.id}
                  category={c}
                  onOpen={() => {
                    setQuery('')
                    onCategoryChange(c.id)
                  }}
                />
              ))}
            </div>
          ) : null}
          {found.length > 0 ? (
            <div role="group" aria-label="Matching items" className={grid}>
              {found.map((i) => (
                <ItemTile key={i.id} item={i} onPick={() => onPick(i, q)} />
              ))}
            </div>
          ) : null}
          {items.data && items.data.total > found.length ? (
            <p className="text-center text-sm text-text-muted">
              Showing {found.length} of {items.data.total} items. Keep typing to narrow it down.
            </p>
          ) : null}
        </div>
      )
  } else if (categoryId) {
    body = items.isPending ? (
      <TileSkeletons photos />
    ) : items.isError && !items.data ? (
      <LoadError what="items" onRetry={() => items.refetch()} />
    ) : items.data.items.length === 0 ? (
      <Empty>No items in this category yet.</Empty>
    ) : (
      <div className={grid}>
        {items.data.items.map((i) => (
          <ItemTile key={i.id} item={i} onPick={() => onPick(i, '')} />
        ))}
      </div>
    )
  } else {
    body = categories.isPending ? (
      <TileSkeletons count={24} />
    ) : categories.isError && !categories.data ? (
      <LoadError what="categories" onRetry={() => categories.refetch()} />
    ) : categories.data.categories.length === 0 ? (
      <Empty>No categories yet. Add items in Catalog to sell them here.</Empty>
    ) : (
      <div className={grid}>
        {categories.data.categories.map((c) => (
          <CategoryTile key={c.id} category={c} onOpen={() => onCategoryChange(c.id)} />
        ))}
      </div>
    )
  }

  return (
    <FullScreenLayer label="Pick an Item">
      <header className="relative flex h-16 shrink-0 items-center justify-center bg-border-subtle px-14 md:h-20">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close item picker"
          className="absolute left-3 flex size-11 items-center justify-center rounded-full text-text-muted transition-colors duration-150 active:bg-black/10 md:left-5 lg:hover:bg-black/5 lg:hover:text-text"
        >
          <ArrowLeft size={22} />
        </button>
        <h1 className="text-base font-semibold text-text">Pick an Item</h1>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-[clamp(1rem,1.5vw,1.5rem)] pt-4 pb-[calc(env(safe-area-inset-bottom)+2rem)]">
        <div className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] sm:gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)]">
          <button
            type="button"
            onClick={() => {
              setQuery('')
              onCategoryChange(null)
            }}
            aria-label="All categories"
            aria-pressed={!categoryId && !searching}
            className="flex h-14 items-center justify-center rounded border border-border bg-bg text-text-muted transition-colors duration-150 active:bg-black/5 lg:hover:bg-surface lg:hover:text-text"
          >
            <House size={24} strokeWidth={1.75} />
          </button>
          <div className="relative">
            <Search size={20} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-text-muted" aria-hidden />
            <label htmlFor="picker-search" className="sr-only">
              Search category &amp; items
            </label>
            <input
              id="picker-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search category & items"
              autoComplete="off"
              className="block h-14 w-full rounded border border-border bg-bg pr-11 pl-12 text-base text-text outline-none transition-colors duration-150 placeholder:text-text-muted focus:border-accent focus:bg-surface md:text-[15px] lg:hover:border-text-faint [&::-webkit-search-cancel-button]:hidden"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-1 flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-text-muted transition-colors duration-150 active:bg-black/10 lg:hover:bg-black/5"
              >
                <X size={18} />
              </button>
            ) : null}
          </div>
        </div>

        {categoryId && !searching ? (
          <nav aria-label="Breadcrumb" className="mt-3 -mb-2">
            <ol className="flex flex-wrap items-center text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => onCategoryChange(null)}
                  className="flex h-11 items-center rounded px-1 text-text-muted transition-colors duration-150 active:text-text lg:h-8 lg:hover:text-text lg:hover:underline"
                >
                  Home
                </button>
              </li>
              <li aria-hidden className="px-1.5 text-text-muted">
                /
              </li>
              <li aria-current="page" className="text-text">
                {category ? `${category.name} (${category.itemCount})` : <Skeleton className="inline-block h-4 w-28 rounded align-middle" />}
              </li>
            </ol>
          </nav>
        ) : null}

        <div className="mt-5">{body}</div>
      </div>
    </FullScreenLayer>
  )
}
