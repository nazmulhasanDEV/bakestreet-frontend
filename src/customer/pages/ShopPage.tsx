import { usePageTitle } from '@/customer/lib/usePageTitle'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ListFilter, X } from 'lucide-react'
import { ArrowLeftIcon, ArrowRightIcon, SearchIcon, ShoppingCartIcon } from '@/customer/components/ui/MuiIcons'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ItemCard } from '@/customer/components/shop/ItemCard'
import { PickDateDialog } from '@/customer/components/shop/PickDateDialog'
import { availableOn, byRank, longDate, matchesSearch, saveDate, savedDate } from '@/customer/lib/shop'
import { storefrontService } from '@/customer/services/storefrontService'
import type { ShopCategory, ShopItem } from '@/customer/types/storefront'
import { bakeryDay } from '@/lib/time'

/** Height of the sticky bar (title row + chips), so a section's heading lands just below it. */
const STICKY_OFFSET = 110

export function ShopPage() {
  usePageTitle('Shop')
  const shop = useQuery({ queryKey: ['storefront', 'shop'], queryFn: storefrontService.shop, staleTime: 5 * 60_000 })
  const [now] = useState(() => new Date())
  const today = bakeryDay(now)
  const items = useMemo(() => shop.data?.items ?? [], [shop.data])
  // The first day anything can be ordered for (the shortest notice), e.g. tomorrow.
  const earliest = useMemo(() => bakeryDay(new Date(now.getTime() + Math.min(24, ...items.map((i) => i.leadTimeHours)) * 3_600_000)), [items, now])

  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [date, setDate] = useState<string | null>(() => savedDate())
  const day = date && date >= earliest ? date : null
  const [picking, setPicking] = useState(false)
  // The item clicked before a date was picked: the dialog checks it on the chosen day, then opens it.
  const [pickingFor, setPickingFor] = useState<ShopItem | null>(null)
  const askDate = (item: ShopItem | null) => {
    setPickingFor(item)
    setPicking(true)
  }
  const [searching, setSearching] = useState(false)
  const [q, setQ] = useState('')
  const [showUnavailable, setShowUnavailable] = useState(false)

  // With a day picked, what can't be had that day moves to "Unavailable".
  // Like the site: the whole list is put in order once, then split into categories (so equal names keep its order).
  const ordered = useMemo(() => [...items].sort(byRank), [items])
  const { available, unavailable } = useMemo(() => {
    if (!day) return { available: ordered, unavailable: [] as ShopItem[] }
    const ok = (i: ShopItem) => availableOn(i, day, now)
    return { available: ordered.filter(ok), unavailable: ordered.filter((i) => !ok(i)) }
  }, [ordered, day, now])

  const sections = useMemo(
    () =>
      (shop.data?.categories ?? [])
        .map((c) => ({ category: c, items: available.filter((i) => i.categories.includes(c.slug)) }))
        .filter((s) => s.items.length > 0),
    [shop.data, available],
  )
  const results = useMemo(() => (q.trim() ? available.filter((i) => matchesSearch(i, q)) : []), [available, q])

  if (shop.isPending) return <ShopSkeleton />
  if (shop.isError) {
    return (
      <div role="alert" className="flex min-h-[60dvh] flex-col items-center justify-center gap-4 px-4 text-center">
        <p className="text-lg text-ink">We couldn&apos;t load the shop.</p>
        <p className="text-muted">{shop.error.message}</p>
        <button type="button" onClick={() => shop.refetch()} className="h-10 rounded bg-brand px-5 text-sm font-medium tracking-wider text-white uppercase shadow-raised transition-colors duration-150 hover:bg-brand-hover">
          Try again
        </button>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-[1200px] pt-8 sm:px-6">
      <div className="sticky top-0 z-10 mb-8 bg-page">
        <div className="px-2 pt-2">
          <div className="flex flex-wrap items-center gap-4">
            <div className="min-w-0 flex-1">
              <div className="mb-2 flex flex-wrap items-center gap-2.5">
                <h1 className="text-[2rem] leading-[1.167] font-bold tracking-[-0.01562em] whitespace-nowrap text-ink">Online Shop</h1>
                <button type="button" onClick={() => askDate(null)} aria-label={day ? `Change date from ${longDate(day)}` : 'Pick a Date'} className="h-6">
                  <span className="text-base leading-6 tracking-[0.00938em] whitespace-nowrap text-brand underline transition-colors duration-150 hover:text-brand-hover">{day ? longDate(day) : 'Pick a Date'}</span>
                </button>
              </div>
            </div>
            <div className="text-right">
              <CartButton />
            </div>
          </div>
        </div>
        {searching ? (
          <SearchBox
            value={q}
            onChange={setQ}
            onClose={() => {
              setQ('')
              setSearching(false)
            }}
          />
        ) : (
          <CategoryBar categories={sections.map((s) => s.category)} onSearch={() => setSearching(true)} />
        )}
      </div>

      {searching && q.trim() ? (
        <section aria-live="polite" className="mt-6">
          {results.length ? (
            <>
              <h2 className="px-2 text-lg font-medium text-ink sm:px-0">
                Search results for &quot;{q.trim()}&quot; ({results.length})
              </h2>
              <Grid items={results} today={today} showCategories onNeedDate={day ? undefined : askDate} />
            </>
          ) : (
            <p className="px-2 py-10 text-center text-base text-muted">No available items match &quot;{q.trim()}&quot;</p>
          )}
        </section>
      ) : (
        <>
          <div className="pb-[200px]">
          {sections.map((s) => (
            <section key={s.category.slug} id={s.category.slug} aria-labelledby={`category-heading-${s.category.slug}`} className="mb-12" style={{ scrollMarginTop: STICKY_OFFSET }}>
              <div className="border-l-[3px] border-muted pl-2 text-left">
                <h2 id={`category-heading-${s.category.slug}`} className="text-[1.05rem] leading-[1.334] font-bold tracking-normal text-ink uppercase">
                  {s.category.name.trim()} ({s.items.length})
                </h2>
              </div>
              <Grid items={s.items} today={today} onNeedDate={day ? undefined : askDate} customCakes={isCakeCategory(s.category.name)} />
            </section>
          ))}
          {day && unavailable.length ? (
            <section aria-labelledby="unavailable-heading" className="mt-12 px-2 sm:px-0">
              <h2 id="unavailable-heading" className="text-[1.05rem] leading-[1.334] font-bold tracking-normal text-ink uppercase">
                Unavailable ({unavailable.length})
              </h2>
              <p className="mt-1 text-base text-muted">
                <button type="button" onClick={() => setShowUnavailable((v) => !v)} aria-expanded={showUnavailable} className="text-brand underline underline-offset-2 hover:text-brand-hover">
                  Click here
                </button>{' '}
                to {showUnavailable ? 'hide' : 'view'} items unavailable for {longDate(day)}.
              </p>
              {showUnavailable ? <Grid items={unavailable} today={today} unavailable /> : null}
            </section>
          ) : null}
          </div>
        </>
      )}

      <PickDateDialog
        open={picking}
        onOpenChange={setPicking}
        today={today}
        earliest={earliest}
        value={day}
        item={pickingFor}
        onPick={(d, openItem) => {
          // As on the site, setting the date starts a fresh cart.
          void storefrontService.newCart().then(() => queryClient.invalidateQueries({ queryKey: ['storefront', 'cart'] }))
          setDate(d)
          saveDate(d)
          setShowUnavailable(false)
          setPicking(false)
          if (openItem && pickingFor) navigate(pickingFor.path)
        }}
      />
    </div>
  )
}

/** The cart icon: back to the shop while empty (as on the site); with a badge and to the cart once something is in it. */
function CartButton() {
  const cart = useQuery({ queryKey: ['storefront', 'cart'], queryFn: storefrontService.cart, staleTime: 30_000 })
  const count = cart.data?.count ?? 0
  return (
    <Link
      to={count && cart.data ? `/cart/${cart.data.id}` : '/shop'}
      aria-label={count ? `View cart, ${count} ${count === 1 ? 'item' : 'items'}` : 'View cart'}
      className="relative inline-flex size-10 shrink-0 items-center justify-center rounded-full p-2 text-black/55 transition-colors duration-150 hover:bg-black/4"
    >
      <ShoppingCartIcon className="size-6" />
      {count ? (
        <span className="absolute top-0.5 right-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1.5 text-xs font-medium text-white tabular-nums" aria-hidden>
          {count}
        </span>
      ) : null}
    </Link>
  )
}

/** Categories that end with the "Custom Cakes — GET A QUOTE" card: "cake(s)", or a name with " cake" in it. */
const isCakeCategory = (name: string) => {
  const n = name.toLowerCase()
  return n === 'cake' || n === 'cakes' || n.includes(' cake')
}

interface GridProps {
  items: ShopItem[]
  today: string
  showCategories?: boolean
  unavailable?: boolean
  /** No date picked yet: clicking an item asks for one first (as on the site). */
  onNeedDate?: (item: ShopItem) => void
  customCakes?: boolean
}

function Grid({ items, today, showCategories, unavailable, onNeedDate, customCakes }: GridProps) {
  return (
    <ul className="mt-4 grid gap-6 sm:grid-cols-2">
      {items.map((i) => (
        <li
          key={i.id}
          onClickCapture={(e) => {
            if (!onNeedDate || unavailable) return
            e.preventDefault()
            e.stopPropagation()
            onNeedDate(i)
          }}
        >
          <ItemCard item={i} today={today} showCategories={showCategories} unavailable={unavailable} />
        </li>
      ))}
      {customCakes ? (
        <li>
          <CustomCakesCard />
        </li>
      ) : null}
    </ul>
  )
}

/** The grey "Custom Cakes / GET A QUOTE" card at the end of the cake categories. */
function CustomCakesCard() {
  return (
    <Link to="/get-quote" aria-label="get a quote" className="mb-4 flex items-center justify-between rounded-[3px] bg-band text-inherit">
      <div className="p-2 text-left">
        <h3 className="text-base leading-[1.167] font-semibold tracking-normal text-ink">Custom Cakes</h3>
        {/* An inline caption on a normal line, as on the site. */}
        <span className="text-xs leading-[1.66] tracking-[0.03333em] text-muted">
          Get the cake of your dreams! We specialize in creating custom cakes for any occasion, from birthdays to weddings, tailored to your unique vision. Choose from 1000s of designs or upload your own to get a quote.
        </span>
      </div>
      <div className="flex min-h-[156px] min-w-[150px] flex-col items-center justify-center rounded-[3px] bg-[#dedede] p-4 text-center text-[#555]">
        <p className="mb-[0.35em] text-[1.3rem] leading-[1.167] font-semibold tracking-normal">GET A</p>
        <p className="text-[1.3rem] leading-[1.167] font-semibold tracking-normal">QUOTE</p>
      </div>
    </Link>
  )
}

/**
 * 🔍, ‹, the category tabs (sideways), ›, between two grey lines, as on the site. A tab jumps to its section and puts
 * it in the address (/shop#bars). (The site doesn't mark the tab of the section being scrolled past.)
 */
function CategoryBar({ categories, onSearch }: { categories: ShopCategory[]; onSearch: () => void }) {
  const { hash } = useLocation()
  const navigate = useNavigate()
  const row = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ start: true, end: false })

  // Opening /shop#bars lands on Bars once the shop has loaded.
  const [arrivedAt] = useState(hash)
  useEffect(() => {
    if (arrivedAt) document.getElementById(decodeURIComponent(arrivedAt.slice(1)))?.scrollIntoView()
  }, [arrivedAt])

  const syncEdges = () => {
    const el = row.current
    if (el) setEdges({ start: el.scrollLeft <= 2, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2 })
  }
  useEffect(syncEdges, [categories])
  const scrollBy = (dx: number) => row.current?.scrollBy({ left: dx, behavior: 'smooth' })
  const arrow = 'flex size-10 shrink-0 items-center justify-center rounded-full p-2 text-[#333] transition-colors duration-150 hover:enabled:bg-black/4 disabled:opacity-30 disabled:text-black/26'

  return (
    <div className="flex items-center overflow-hidden border-y-2 border-[#ddd]">
      <button type="button" onClick={onSearch} aria-label="search items" className="flex size-10 shrink-0 items-center justify-center rounded-full p-2 text-[#333] transition-colors duration-150 hover:bg-black/4">
        <SearchIcon className="size-6" />
      </button>
      <div className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden">
        <button type="button" onClick={() => scrollBy(-300)} disabled={edges.start} aria-label="Scroll categories left" className={arrow}>
          <ArrowLeftIcon className="size-6" />
        </button>
        <nav aria-label="Product categories" ref={row} onScroll={syncEdges} className="no-scrollbar flex min-w-0 flex-1 overflow-x-auto whitespace-nowrap">
          {categories.map((c) => (
            <a
              key={c.slug}
              href={`#${c.slug}`}
              data-slug={c.slug}
              onClick={(e) => {
                e.preventDefault()
                navigate({ hash: c.slug }, { replace: true })
                document.getElementById(c.slug)?.scrollIntoView({ behavior: 'smooth' })
              }}
              className="flex shrink-0 items-center border-b-2 border-transparent p-3 text-xs leading-[1.5] tracking-[0.15008px] whitespace-nowrap text-[#333] uppercase transition-colors duration-150 hover:text-ink"
            >
              {c.name.trim()}
            </a>
          ))}
        </nav>
        <button type="button" onClick={() => scrollBy(300)} disabled={edges.end} aria-label="Scroll categories right" className={arrow}>
          <ArrowRightIcon className="size-6" />
        </button>
      </div>
    </div>
  )
}

function SearchBox({ value, onChange, onClose }: { value: string; onChange: (v: string) => void; onClose: () => void }) {
  return (
    <div className="flex h-[54px] items-center gap-2 rounded border-2 border-brand bg-surface pr-1 pl-3 shadow-sm">
      <ListFilter size={22} className="shrink-0 text-black/55" aria-hidden />
      <label htmlFor="shop-search" className="sr-only">
        Search items
      </label>
      <input
        id="shop-search"
        type="search"
        autoFocus
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && onClose()}
        className="min-w-0 flex-1 bg-transparent text-base text-ink outline-none [&::-webkit-search-cancel-button]:hidden"
      />
      <button type="button" onClick={onClose} aria-label="Close search" className="flex size-10 shrink-0 items-center justify-center rounded-full text-black/55 transition-colors duration-150 hover:bg-black/5">
        <X size={22} />
      </button>
    </div>
  )
}

function ShopSkeleton() {
  return (
    <div className="mx-auto max-w-[1200px] pt-10 sm:px-6" aria-busy="true" aria-label="Loading">
      <div className="mx-2 h-9 w-56 animate-pulse rounded bg-black/8" />
      <div className="mt-4 h-[46px] animate-pulse rounded bg-black/5" />
      <div className="mt-8 h-6 w-40 animate-pulse rounded bg-black/8" />
      <div className="mt-4 grid gap-6 sm:grid-cols-2">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-[150px] animate-pulse rounded-[6px] bg-black/5" />
        ))}
      </div>
    </div>
  )
}
