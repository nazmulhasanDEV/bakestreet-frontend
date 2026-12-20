import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/cn'

interface SliderProps {
  label: string
  slides: ReactNode[]
  /** Width of each slide (Tailwind classes); full width by default. */
  slideClassName?: string
  /** Moves on by itself every so many ms (paused while hovered or focused); off when 0. */
  autoplayMs?: number
  /** Wraps from the last slide to the first (and back); off = ‹ / › stop at the ends (item photos). */
  loop?: boolean
  className?: string
}

/**
 * One row of slides, moved with ‹ › (round buttons, bottom left), a swipe, or the arrow keys, with an
 * "n / total" counter on the right — the site's slider. It loops, and pauses its autoplay while in use.
 */
export function Slider({ label, slides, slideClassName = 'basis-full', autoplayMs = 0, loop = true, className }: SliderProps) {
  const [index, setIndex] = useState(0)
  const [offset, setOffset] = useState(0)
  const [paused, setPaused] = useState(false)
  const track = useRef<HTMLDivElement>(null)
  const swipeStart = useRef<number | null>(null)
  const count = slides.length
  const go = (n: number) => setIndex(loop ? ((n % count) + count) % count : Math.min(count - 1, Math.max(0, n)))

  // Line the current slide up with the left edge (slides may be narrower than the frame).
  useLayoutEffect(() => {
    const measure = () => setOffset((track.current?.children[index] as HTMLElement | undefined)?.offsetLeft ?? 0)
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [index, count])

  useEffect(() => {
    if (!autoplayMs || paused || count < 2) return
    const id = window.setTimeout(() => setIndex((i) => (i + 1) % count), autoplayMs)
    return () => window.clearTimeout(id)
  }, [autoplayMs, paused, index, count])

  if (count === 0) return null
  const arrow = 'flex size-9 items-center justify-center rounded-full border border-black/12 p-[5px] text-black/55 transition-colors duration-150 hover:enabled:bg-black/4 active:enabled:bg-black/10 disabled:text-black/26'
  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      className={className}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') go(index - 1)
        if (e.key === 'ArrowRight') go(index + 1)
      }}
    >
      <div
        className="overflow-hidden"
        onPointerDown={(e) => (swipeStart.current = e.clientX)}
        onPointerUp={(e) => {
          if (swipeStart.current === null) return
          const dx = e.clientX - swipeStart.current
          swipeStart.current = null
          if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1))
        }}
        onPointerCancel={() => (swipeStart.current = null)}
      >
        <div ref={track} className="flex touch-pan-y transition-transform duration-500 ease-out" style={{ transform: `translateX(-${offset}px)` }}>
          {slides.map((slide, n) => (
            <div key={n} role="group" aria-roledescription="slide" aria-label={`${n + 1} of ${count}`} aria-hidden={n !== index} className={cn('min-w-0 shrink-0 grow-0', slideClassName)}>
              {slide}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-2 flex items-center justify-between px-2">
        <div className="flex gap-1">
          <button type="button" onClick={() => go(index - 1)} disabled={!loop && index === 0} aria-label="previous slide" className={arrow}>
            <ChevronLeft size={24} strokeWidth={2} />
          </button>
          <button type="button" onClick={() => go(index + 1)} disabled={!loop && index === count - 1} aria-label="next slide" className={arrow}>
            <ChevronRight size={24} strokeWidth={2} />
          </button>
        </div>
        <span className="text-xs leading-[1.66] tracking-[0.03333em] text-muted" aria-live="polite">
          {index + 1} / {count}
        </span>
      </div>
    </div>
  )
}
