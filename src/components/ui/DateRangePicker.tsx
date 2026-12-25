import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/cn'
import { addDays, bakeryDay, dayKeyOf } from '@/lib/time'

const monthTitle = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' })
const fullDay = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
const shortDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

const parse = (key: string) => new Date(`${key}T00:00`)
const monthOf = (key: string) => {
  const d = parse(key)
  return new Date(d.getFullYear(), d.getMonth(), 1)
}
const shiftMonth = (month: Date, by: number) => new Date(month.getFullYear(), month.getMonth() + by, 1)
const daysBetween = (from: string, to: string) => Math.round((parse(to).getTime() - parse(from).getTime()) / 86_400_000) + 1

/** "Dec 18, 2026" */
const formatDayShort = (key: string) => shortDay.format(parse(key))

/** Quick ranges, counted on the bakery's clock. */
function presets(): { label: string; from: string; to: string }[] {
  const today = bakeryDay()
  const t = parse(today)
  const firstOfMonth = dayKeyOf(new Date(t.getFullYear(), t.getMonth(), 1))
  const lastMonthStart = dayKeyOf(new Date(t.getFullYear(), t.getMonth() - 1, 1))
  const lastMonthEnd = dayKeyOf(new Date(t.getFullYear(), t.getMonth(), 0))
  return [
    { label: 'Today', from: today, to: today },
    { label: 'Yesterday', from: addDays(today, -1), to: addDays(today, -1) },
    { label: 'Last 7 days', from: addDays(today, -6), to: today },
    { label: 'Last 30 days', from: addDays(today, -29), to: today },
    { label: 'This month', from: firstOfMonth, to: today },
    { label: 'Last month', from: lastMonthStart, to: lastMonthEnd },
  ]
}

interface DateRangePickerProps {
  from: string
  to: string
  /** Called once both days are chosen (or a quick range is tapped). */
  onPick: (from: string, to: string) => void
}

/**
 * Quick ranges plus a calendar: tap the first day, then the last; the days between are shaded.
 * One month on phones, two side by side on large screens.
 */
export function DateRangePicker({ from, to, onPick }: DateRangePickerProps) {
  const today = bakeryDay()
  // Show the month the range ends in, with the month before beside it on large screens.
  const [month, setMonth] = useState(() => monthOf(to || from || today))
  const [start, setStart] = useState<string | null>(null)
  const [hover, setHover] = useState<string | null>(null)

  // While picking, the shaded range runs from the first tap to the hovered day.
  const lo = start ? (hover && hover < start ? hover : start) : from
  const hi = start ? (hover && hover > start ? hover : start) : to

  function tap(day: string) {
    if (!start) {
      setStart(day)
      return
    }
    const [a, b] = day < start ? [day, start] : [start, day]
    setStart(null)
    onPick(a, b)
  }

  const presetList = presets()
  const navButton = 'flex size-11 items-center justify-center rounded-full text-text transition-colors duration-150 active:bg-black/10 lg:size-9 lg:hover:bg-black/5'

  return (
    <div className="flex flex-col lg:flex-row">
      <div role="group" aria-label="Quick ranges" className="flex flex-wrap gap-2 border-b border-border-subtle pb-3 lg:w-40 lg:flex-col lg:flex-nowrap lg:gap-1 lg:border-r lg:border-b-0 lg:pr-3 lg:pb-0">
        {presetList.map((p) => {
          const on = !start && p.from === from && p.to === to
          return (
            <button
              key={p.label}
              type="button"
              aria-pressed={on}
              onClick={() => onPick(p.from, p.to)}
              className={cn(
                'min-h-11 rounded-full border px-3 text-sm transition-colors duration-150 lg:min-h-9 lg:rounded lg:border-0 lg:text-left',
                on ? 'border-accent bg-accent-tint font-semibold text-accent' : 'border-border text-text active:bg-black/10 lg:hover:bg-black/5',
              )}
            >
              {p.label}
            </button>
          )
        })}
      </div>

      <div className="pt-3 lg:pt-0 lg:pl-4">
        <div className="flex gap-6">
          {[shiftMonth(month, -1), month].map((m, i) => (
            <div key={dayKeyOf(m)} className={cn('w-full lg:w-[280px]', i === 0 && 'hidden lg:block')}>
              <div className="flex h-11 items-center justify-between lg:h-9">
                <button type="button" aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))} className={cn(navButton, i === 1 && 'lg:invisible')}>
                  <ChevronLeft size={20} />
                </button>
                <p className="text-base font-semibold text-text" aria-live="polite">
                  {monthTitle.format(m)}
                </p>
                <button type="button" aria-label="Next month" onClick={() => setMonth(shiftMonth(month, 1))} className={cn(navButton, i === 0 && 'invisible')}>
                  <ChevronRight size={20} />
                </button>
              </div>
              <MonthGrid month={m} today={today} lo={lo} hi={hi} onTap={tap} onHover={start ? setHover : undefined} />
            </div>
          ))}
        </div>

        <div className="mt-2 flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-border-subtle pt-2 text-sm">
          <p className="text-text-muted" aria-live="polite">
            {start ? (
              <>
                <span className="font-semibold text-text">{formatDayShort(start)}</span> – now tap the last day
              </>
            ) : from && to ? (
              <>
                <span className="font-semibold text-text">
                  {formatDayShort(from)} – {formatDayShort(to)}
                </span>{' '}
                · {daysBetween(from, to)} {daysBetween(from, to) === 1 ? 'day' : 'days'}
              </>
            ) : (
              'Tap the first day'
            )}
          </p>
          <button
            type="button"
            onClick={() => {
              setStart(null)
              setMonth(monthOf(today))
            }}
            className="min-h-11 rounded px-2 font-medium text-accent transition-colors duration-150 active:bg-black/10 lg:min-h-9 lg:hover:bg-black/5"
          >
            Go to today
          </button>
        </div>
      </div>
    </div>
  )
}

function MonthGrid({
  month,
  today,
  lo,
  hi,
  onTap,
  onHover,
}: {
  month: Date
  today: string
  lo: string
  hi: string
  onTap: (day: string) => void
  onHover?: (day: string | null) => void
}) {
  const leading = month.getDay()
  const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const cells: (string | null)[] = [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: count }, (_, i) => dayKeyOf(new Date(month.getFullYear(), month.getMonth(), i + 1))),
  ]

  return (
    <div role="grid" aria-label={monthTitle.format(month)} className="grid grid-cols-7 text-center" onMouseLeave={() => onHover?.(null)}>
      {WEEKDAYS.map((d) => (
        <span key={d} className="py-1.5 text-xs font-medium text-text-muted" aria-hidden>
          {d}
        </span>
      ))}
      {cells.map((day, i) => {
        if (!day) return <span key={`blank-${i}`} aria-hidden />
        const isEnd = day === lo || day === hi
        const inside = Boolean(lo && hi) && day > lo && day < hi
        const single = lo === hi
        return (
          <div
            key={day}
            role="gridcell"
            className={cn(
              'flex justify-center py-0.5',
              inside && 'bg-accent-tint',
              !single && day === lo && 'bg-linear-to-r from-transparent from-50% to-accent-tint to-50%',
              !single && day === hi && 'bg-linear-to-l from-transparent from-50% to-accent-tint to-50%',
            )}
          >
            <button
              type="button"
              aria-pressed={isEnd || inside}
              aria-label={`${fullDay.format(parse(day))}${day === today ? ' (today)' : ''}`}
              onClick={() => onTap(day)}
              onMouseEnter={() => onHover?.(day)}
              onFocus={() => onHover?.(day)}
              className={cn(
                'flex size-11 items-center justify-center rounded-full text-[15px] tabular transition-colors duration-150 lg:size-9',
                isEnd ? 'bg-accent font-semibold text-white' : cn('text-text active:bg-black/10 lg:hover:bg-black/10', day === today && 'font-semibold ring-1 ring-text ring-inset'),
              )}
            >
              {Number(day.slice(8))}
            </button>
          </div>
        )
      })}
    </div>
  )
}
