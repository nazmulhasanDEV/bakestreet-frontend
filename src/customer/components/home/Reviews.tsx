import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Slider } from '@/customer/components/ui/Slider'
import { Stars } from '@/customer/components/ui/Stars'
import type { Review } from '@/customer/types/storefront'

/**
 * "Wall of Love": masonry of review cards (4 columns from 900px, 2 from 600px, each card into the shortest column,
 * fading in one after another as they come into view); phones get a slider instead (every 3s, loops).
 */
export function Reviews({ reviews }: { reviews: Review[] }) {
  const phone = useMedia('(max-width: 599.95px)')
  return (
    <section id="reviews" aria-labelledby="reviews-title" className="bg-page px-4 pt-[120px] pb-14">
      <div className="mx-auto max-w-[900px] px-4 sm:px-6">
        <div className="mb-16 text-center">
          <h2 id="reviews-title" className="mb-[0.35em] text-[calc(1rem+2.2vw)] leading-[1.2] font-semibold tracking-[-0.00833em] text-ink">
            Wall of Love
          </h2>
          <p className="text-[calc(0.75rem+0.75vw)] leading-[1.75] tracking-[0.00938em] text-muted">We&apos;re grateful for your love &amp; support</p>
        </div>
      </div>
      {phone ? (
        <Slider
          label="Reviews"
          autoplayMs={3000}
          slides={reviews.map((r) => (
            <div key={r.id} className="px-4">
              <ReviewCard review={r} />
            </div>
          ))}
        />
      ) : (
        <Masonry reviews={reviews} />
      )}
    </section>
  )
}

/** MUI's masonry: cards measured, each placed in the shortest column so far; columns are (width − 16px × columns) ÷ columns. */
function Masonry({ reviews }: { reviews: Review[] }) {
  const columns = useMedia('(min-width: 900px)') ? 4 : 2
  const box = useRef<HTMLDivElement>(null)
  const [heights, setHeights] = useState<number[]>([])

  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    // By review order (the cards sit column by column on screen).
    const measure = () => {
      const next: number[] = []
      el.querySelectorAll<HTMLElement>('[data-card]').forEach((c) => (next[Number(c.dataset.card)] = c.offsetHeight))
      setHeights((prev) => (prev.length === next.length && prev.every((h, i) => h === next[i]) ? prev : next))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [columns, reviews.length])

  const placed: number[][] = Array.from({ length: columns }, () => [])
  const fill = new Array<number>(columns).fill(0)
  reviews.forEach((_, i) => {
    const c = fill.indexOf(Math.min(...fill))
    placed[c]!.push(i)
    fill[c]! += (heights[i] ?? 0) + 16
  })

  return (
    // MUI leaves one gap (16px) of room under the tallest column.
    <div ref={box} className="flex gap-4 pb-4">
      {placed.map((col, n) => (
        <ul key={n} className="flex min-w-0 flex-col gap-4" style={{ width: `calc((100% - ${16 * columns}px) / ${columns})` }}>
          {col.map((i) => (
            <li key={reviews[i]!.id} data-card={i}>
              <Appear index={i}>
                <ReviewCard review={reviews[i]!} />
              </Appear>
            </li>
          ))}
        </ul>
      ))}
    </div>
  )
}

/** Fades in from up-left once it scrolls into view, a beat after the one before (as on the site). */
function Appear({ index, children }: { index: number; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => {
      if (e?.isIntersecting) {
        setShown(true)
        io.disconnect()
      }
    })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return (
    <div ref={ref} className="transition-[opacity,translate] duration-300 ease-out" style={{ opacity: shown ? 1 : 0, translate: shown ? '0 0' : '-50px -50px', transitionDelay: `${index * 100}ms` }}>
      {children}
    </div>
  )
}

function ReviewCard({ review: r }: { review: Review }) {
  return (
    <article className="rounded-[4px] bg-surface px-4 pt-4 pb-6">
      <header className="flex flex-wrap items-center gap-2">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-avatar text-xl text-[#333]" aria-hidden>
          {r.initial}
        </span>
        <div>
          <h3 className="inline text-[17.6px] leading-[1.75] font-normal tracking-[0.00938em] text-ink">{r.author}</h3>
          <span className="text-xs leading-[1.66] tracking-[0.03333em] whitespace-pre text-muted">{`  via ${r.source}`}</span>
        </div>
      </header>
      <div className="pt-2">
        <Stars rating={r.rating} />
        <p className="mt-4 text-left text-base leading-[1.5] tracking-[0.00938em] text-muted">{r.text}</p>
      </div>
    </article>
  )
}

function useMedia(query: string) {
  const [match, setMatch] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const m = window.matchMedia(query)
    const sync = () => setMatch(m.matches)
    sync()
    m.addEventListener('change', sync)
    return () => m.removeEventListener('change', sync)
  }, [query])
  return match
}
