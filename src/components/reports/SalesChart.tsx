import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { formatMoney } from '@/lib/money'
import { showDay } from '@/lib/reportFormat'
import type { Cents } from '@/types/domain'

const HEIGHT = 270
const PAD = { top: 52, right: 40, bottom: 52, left: 64 }
const tickDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })
const tickAmount = new Intl.NumberFormat('en-US')

/** Round steps (1, 2, 2.5 or 5 × 10ⁿ dollars) that cover the highest day in about three. */
function scale(highest: Cents): { top: Cents; step: Cents } {
  const rough = Math.max(highest, 300) / 3
  const unit = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map((n) => n * unit).find((n) => n >= rough)!
  return { top: Math.max(1, Math.ceil(highest / step)) * step, step }
}

/** A smooth line through the points that never goes above or below two neighbors (monotone cubic). */
function smoothPath(points: { x: number; y: number }[]): string {
  const slope = (i: number) => (points[i + 1]!.y - points[i]!.y) / (points[i + 1]!.x - points[i]!.x)
  const tangent = (i: number) => {
    if (i === 0) return slope(0)
    if (i === points.length - 1) return slope(i - 1)
    const [a, b] = [slope(i - 1), slope(i)]
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
  }
  return points.reduce((path, p, i) => {
    if (i === 0) return `M${p.x},${p.y}`
    const before = points[i - 1]!
    const third = (p.x - before.x) / 3
    return `${path}C${before.x + third},${before.y + tangent(i - 1) * third} ${p.x - third},${p.y - tangent(i) * third} ${p.x},${p.y}`
  }, '')
}

/** "Sales (USD)": a line with one point per day. Pointing at it, or the arrow keys, read out a day; the table below has every figure. */
export function SalesChart({ days }: { days: { date: string; total: Cents }[] }) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [active, setActive] = useState<number | null>(null)
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry!.contentRect.width)))
    observer.observe(box.current!)
    return () => observer.disconnect()
  }, [])

  const plot = { width: Math.max(1, width - PAD.left - PAD.right), height: HEIGHT - PAD.top - PAD.bottom }
  const { top, step } = scale(Math.max(...days.map((d) => d.total)))
  const points = days.map((d, i) => ({
    x: PAD.left + (days.length === 1 ? plot.width / 2 : (i / (days.length - 1)) * plot.width),
    y: PAD.top + plot.height * (1 - d.total / top),
  }))
  const floor = PAD.top + plot.height
  // Only as many dates as fit next to each other.
  const every = Math.max(1, Math.ceil(days.length / Math.max(1, Math.floor(plot.width / 64))))
  const shown = active === null ? null : Math.min(active, days.length - 1)
  const point = shown === null ? null : points[shown]!

  function follow(e: PointerEvent<SVGSVGElement>) {
    const x = e.clientX - e.currentTarget.getBoundingClientRect().left - PAD.left
    setActive(Math.min(days.length - 1, Math.max(0, Math.round((x / plot.width) * (days.length - 1)))))
  }
  function step1(e: KeyboardEvent) {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
    if (!move) return
    e.preventDefault()
    setActive((i) => Math.min(days.length - 1, Math.max(0, (i ?? (move > 0 ? -1 : days.length)) + move)))
  }

  return (
    <figure className="mt-4 rounded bg-border-subtle" aria-label="Sales by day">
      <div ref={box} className="relative" style={{ height: HEIGHT }}>
        <p className="absolute inset-x-0 top-3.5 flex items-center justify-center gap-1.5 text-lg text-text">
          <span className="size-5 bg-accent" aria-hidden />
          Sales (USD)
        </p>
        {width > 0 ? (
          <svg
            width={width}
            height={HEIGHT}
            tabIndex={0}
            role="img"
            aria-label={`Sales per day from ${showDay(days[0]!.date)} to ${showDay(days.at(-1)!.date)}. Use the arrow keys to read each day.`}
            className="relative block touch-pan-y rounded"
            onPointerMove={follow}
            onPointerDown={follow}
            onPointerLeave={() => setActive(null)}
            onBlur={() => setActive(null)}
            onKeyDown={step1}
          >
            <g className="fill-text text-[13px]">
              {Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step).map((value) => {
                const y = PAD.top + plot.height * (1 - value / top)
                return (
                  <g key={value}>
                    <line x1={PAD.left - 6} x2={PAD.left} y1={y} y2={y} className="stroke-text" />
                    <text x={PAD.left - 10} y={y} textAnchor="end" dominantBaseline="central">
                      {tickAmount.format(value / 100)}
                    </text>
                  </g>
                )
              })}
              {days.map((d, i) =>
                i % every === 0 ? (
                  <g key={d.date}>
                    <line x1={points[i]!.x} x2={points[i]!.x} y1={floor} y2={floor + 6} className="stroke-text" />
                    <text x={points[i]!.x} y={floor + 21} textAnchor="middle">
                      {tickDay.format(new Date(`${d.date}T00:00`))}
                    </text>
                  </g>
                ) : null,
              )}
            </g>
            <path d={`M${PAD.left},${PAD.top}V${floor}H${width - PAD.right}`} className="fill-none stroke-text" strokeWidth={1.5} />
            {point ? <line x1={point.x} x2={point.x} y1={PAD.top} y2={floor} className="stroke-text-faint" /> : null}
            <path d={smoothPath(points)} className="fill-none stroke-accent" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
            {points.map((p, i) =>
              // Too many days: the line alone, and the one pointed at.
              days.length <= 31 || i === shown ? (
                <circle key={days[i]!.date} cx={p.x} cy={p.y} r={i === shown ? 6 : 4.5} className="fill-surface stroke-accent" strokeWidth={2} />
              ) : null,
            )}
          </svg>
        ) : null}
        {point && shown !== null ? (
          <div
            role="status"
            className="pointer-events-none absolute z-10 rounded bg-surface px-3 py-2 text-sm whitespace-nowrap shadow-lg"
            style={{ left: Math.min(Math.max(point.x, 70), width - 70), top: Math.max(point.y - 14, 60), transform: `translate(-50%, ${point.y > 120 ? '-100%' : '28px'})` }}
          >
            <p className="tabular font-bold text-text">{formatMoney(days[shown]!.total)}</p>
            <p className="text-text/70">{showDay(days[shown]!.date)}</p>
          </div>
        ) : null}
      </div>
    </figure>
  )
}
