import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, ListFilter, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { cn } from '@/lib/cn'
import { usePageTitle } from '@/customer/lib/usePageTitle'
import { storefrontService } from '@/customer/services/storefrontService'
import type { Design } from '@/customer/types/storefront'

const FEATURED = 'Featured'

/**
 * /gallery — "Gallery": FEATURED, then a tab per category (wedding, kids, women, men); each photo opens full screen,
 * and GET QUOTE starts a quote with it (/get-quote/photo?pic=…).
 */
export function GalleryPage() {
  usePageTitle('Gallery')
  const [tab, setTab] = useState(FEATURED)
  const [limit, setLimit] = useState<number | undefined>(undefined)
  const [filter, setFilter] = useState('')
  const gallery = useQuery({ queryKey: ['storefront', 'gallery'], queryFn: storefrontService.gallery, staleTime: 5 * 60_000 })
  const tagged = useQuery({ queryKey: ['storefront', 'gallery', tab, limit], queryFn: () => storefrontService.galleryTag(tab, limit), enabled: tab !== FEATURED, staleTime: 5 * 60_000 })
  const shown = tab === FEATURED ? gallery.data && { photos: gallery.data.featured, limit: gallery.data.limit } : tagged.data
  const loading = gallery.isPending || (tab !== FEATURED && tagged.isPending)
  const error = gallery.error ?? (tab !== FEATURED ? tagged.error : null)
  const chips = tab === FEATURED || !shown ? [] : subTags(shown.photos, tab)

  const pick = (t: string) => {
    setTab(t)
    setLimit(undefined)
    setFilter('')
  }

  return (
    <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
      <div className="pt-12">
        <h1 className="mb-[11px] text-[32px] leading-[1.167] font-bold tracking-[-0.5px] text-ink">{gallery.data?.title ?? 'Gallery'}</h1>
        <p className="text-base tracking-[0.15px] text-muted">{gallery.data?.description ?? 'Filter photos by category or select a design to request a quote.'}</p>
      </div>
      <div className="pb-[200px]">
        <div className="sticky top-0 z-10 my-8 border border-[#eee] bg-band">
          <Tabs tabs={[FEATURED, ...(gallery.data?.tags ?? [])]} value={tab} onChange={pick} />
        </div>

        {error ? (
          <p role="alert" className="py-10 text-center text-muted">
            {error.message}
          </p>
        ) : loading || !shown ? (
          <div role="progressbar" aria-label="Loading photos" className="h-1 overflow-hidden bg-[#daa2a9]">
            <div className="h-full w-2/5 animate-[indeterminate_1.4s_ease-in-out_infinite] bg-brand" />
          </div>
        ) : (
          <>
            <div className="my-4 grid grid-cols-2 gap-6 sm:grid-cols-4">
              {chips.length ? (
                <div className="col-span-full flex flex-wrap items-center gap-[5px] border border-[#ddd] px-2 py-4" role="group" aria-label="Filter photos">
                  <ListFilter size={24} className="text-ink" aria-hidden />
                  {chips.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-pressed={filter === c}
                      onClick={() => setFilter(c)}
                      className={cn('h-6 rounded-full px-2 text-[13px] leading-6 transition-colors duration-150', filter === c ? 'bg-brand text-white hover:bg-brand-hover' : 'bg-black/8 text-ink hover:bg-black/12')}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              ) : null}
              {shown.photos.map((p, i) =>
                // The site asks for one photo more than it shows (to know there are more); that one stays hidden.
                i === shown.limit || (filter && !p.tags.includes(filter)) ? null : <GalleryPhoto key={p.id} photo={p} />,
              )}
            </div>
            {tab !== FEATURED && shown.photos.length > shown.limit ? (
              <div className="my-8 text-center">
                <button type="button" onClick={() => setLimit(shown.limit * 2)} className="h-[42px] rounded-[4px] bg-brand px-[22px] text-[15px] font-medium tracking-[0.43px] text-white uppercase shadow-raised transition-colors duration-150 hover:bg-brand-hover">
                  Show More Photos...
                </button>
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  )
}

/**
 * The chips over a category's photos: the other tags found on more than 5 of them, most common first (the first 9),
 * worked out exactly as the site does.
 */
function subTags(photos: Design[], tab: string): string[] {
  // A plain object on purpose: like the site, number-like tags ("21") then come first, in the same order.
  const count: Record<string, number> = {}
  for (const p of photos) for (const t of p.tags) if (t !== tab) count[t] = (count[t] ?? 0) + 1
  return Object.entries(count)
    .filter(([, n]) => n > 5)
    .sort((a, b) => (a[1] > b[1] ? -1 : 1))
    .slice(0, 9)
    .map(([t]) => t)
}

/** The site's tab row: spaced caps, red underline under the chosen one; ‹ › appear when they don't all fit (phones). */
function Tabs({ tabs, value, onChange }: { tabs: string[]; value: string; onChange: (tab: string) => void }) {
  const scroller = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ overflow: false, start: true, end: true })
  const [bar, setBar] = useState({ left: 0, width: 0 })

  useLayoutEffect(() => {
    const el = scroller.current
    if (!el) return
    const measure = () => {
      setEdges({ overflow: el.scrollWidth > el.clientWidth + 1, start: el.scrollLeft <= 0, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 1 })
      const active = el.querySelector<HTMLElement>('[aria-selected="true"]')
      if (active) setBar({ left: active.offsetLeft, width: active.offsetWidth })
    }
    measure()
    el.addEventListener('scroll', measure)
    window.addEventListener('resize', measure)
    return () => {
      el.removeEventListener('scroll', measure)
      window.removeEventListener('resize', measure)
    }
  }, [value, tabs.length])

  const nudge = (dir: 1 | -1) => scroller.current?.scrollBy({ left: dir * (scroller.current.clientWidth * 0.8), behavior: 'smooth' })
  const arrow = 'flex w-10 shrink-0 items-center justify-center text-black/55 transition-opacity duration-150'

  return (
    <div className="flex min-h-12">
      {edges.overflow ? (
        <button type="button" onClick={() => nudge(-1)} aria-label="Scroll tabs left" className={cn(arrow, edges.start && 'pointer-events-none opacity-0')}>
          <ChevronLeft size={20} />
        </button>
      ) : null}
      <div ref={scroller} className="no-scrollbar relative flex-1 overflow-x-auto">
        <div role="tablist" aria-label="Photo categories" className="flex">
          {tabs.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={t === value}
              tabIndex={t === value ? 0 : -1}
              onClick={() => onChange(t)}
              onKeyDown={(e) => {
                const i = tabs.indexOf(t)
                const next = e.key === 'ArrowRight' ? tabs[(i + 1) % tabs.length] : e.key === 'ArrowLeft' ? tabs[(i - 1 + tabs.length) % tabs.length] : null
                if (next) {
                  e.preventDefault()
                  onChange(next)
                  requestAnimationFrame(() => scroller.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus())
                }
              }}
              className={cn('min-h-12 min-w-[90px] shrink-0 px-4 py-3 text-xs leading-[1.25] font-medium tracking-[0.34px] uppercase transition-colors duration-150', t === value ? 'text-brand' : 'text-muted hover:text-ink')}
            >
              {t}
            </button>
          ))}
        </div>
        <span aria-hidden className="absolute bottom-0 h-0.5 bg-brand transition-all duration-300" style={{ left: bar.left, width: bar.width }} />
      </div>
      {edges.overflow ? (
        <button type="button" onClick={() => nudge(1)} aria-label="Scroll tabs right" className={cn(arrow, edges.end && 'pointer-events-none opacity-0')}>
          <ChevronRight size={20} />
        </button>
      ) : null}
    </div>
  )
}

/** A square photo (opens full screen) with GET QUOTE under it. */
function GalleryPhoto({ photo }: { photo: Design }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="text-center">
      <button type="button" onClick={() => setOpen(true)} aria-label="Expand image" className="relative block aspect-square w-full">
        <img src={photo.imageUrl} alt="" loading="lazy" decoding="async" className="absolute inset-0 size-full cursor-pointer rounded-[4px] border border-band object-cover" />
      </button>
      <Link
        to={`/get-quote/photo?pic=${encodeURIComponent(photo.imageUrl)}`}
        className="flex h-[36.5px] w-full items-center justify-center rounded-[4px] bg-brand text-sm font-medium tracking-[0.4px] text-white uppercase shadow-raised transition-colors duration-150 hover:bg-brand-hover"
      >
        Get Quote
      </Link>
      {open ? <Lightbox src={photo.imageUrl} onClose={() => setOpen(false)} /> : null}
    </div>
  )
}

/** Full screen, black, the photo fitted in; a click anywhere, × or Esc closes it. */
function Lightbox({ src, onClose }: { src: string; onClose: () => void }) {
  const close = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    close.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      before?.focus()
    }
  }, [onClose])
  return (
    <div role="dialog" aria-modal="true" aria-label="Photo" onClick={onClose} className="fixed inset-0 z-50 flex flex-col bg-black text-white">
      <div className="relative h-16 shrink-0">
        <button ref={close} type="button" onClick={onClose} aria-label="close" className="absolute top-2 right-2 flex size-12 items-center justify-center rounded-full transition-colors duration-150 hover:bg-white/10">
          <X size={24} />
        </button>
      </div>
      <div className="relative mx-6 mb-6 h-[90vh] max-h-[calc(100dvh-88px)]">
        <img src={src} alt="" className="absolute inset-0 size-full object-contain" />
      </div>
    </div>
  )
}
