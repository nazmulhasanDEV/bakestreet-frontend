import { useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/cn'
import { dayKey } from '@/customer/lib/shop'

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

interface MonthCalendarProps {
  /** Today (circled) and the first day that can be picked (YYYY-MM-DD). */
  today: string
  earliest: string
  value: string | null
  onPick: (day: string) => void
  /** Other days that can't be picked (e.g. an item in the cart isn't made that day). */
  isOff?: (day: string) => boolean
}

/** The site's month calendar: "November 2026 ▾" (month list), ‹ ›, days before `earliest` greyed out. */
export function MonthCalendar({ today, earliest, value, onPick, isOff }: MonthCalendarProps) {
  const start = (value ?? earliest).split('-').map(Number) as [number, number, number]
  const [month, setMonth] = useState({ y: start[0], m: start[1] - 1 })
  const [choosingMonth, setChoosingMonth] = useState(false)
  const [ey, em] = earliest.split('-').map(Number) as [number, number]
  const atFirstMonth = month.y < ey || (month.y === ey && month.m <= em - 1)

  const first = new Date(month.y, month.m, 1)
  const daysInMonth = new Date(month.y, month.m + 1, 0).getDate()
  const cells: (string | null)[] = [...Array<null>(first.getDay()).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => dayKey(new Date(month.y, month.m, i + 1)))]
  const step = (n: number) => setMonth(({ y, m }) => ({ y: y + Math.floor((m + n) / 12), m: (((m + n) % 12) + 12) % 12 }))
  // The next 12 months, for the ▾ list.
  const months = Array.from({ length: 12 }, (_, i) => ({ y: ey + Math.floor((em - 1 + i) / 12), m: (em - 1 + i) % 12 }))

  return (
    <div className="w-[320px] max-w-full">
      <div className="flex h-10 items-center justify-between pl-6">
        <button type="button" onClick={() => setChoosingMonth((v) => !v)} aria-expanded={choosingMonth} className="flex items-center gap-1 rounded px-1 text-base font-medium text-ink transition-colors duration-150 hover:bg-black/5">
          {MONTH_NAMES[month.m]} {month.y}
          <ChevronDown size={18} className={cn('transition-transform duration-200', choosingMonth && 'rotate-180')} aria-hidden />
        </button>
        {!choosingMonth ? (
          <div className="flex">
            <button type="button" onClick={() => step(-1)} disabled={atFirstMonth} aria-label="Previous month" className="flex size-10 items-center justify-center rounded-full text-ink transition-colors duration-150 hover:enabled:bg-black/5 disabled:text-black/25">
              <ChevronLeft size={20} />
            </button>
            <button type="button" onClick={() => step(1)} aria-label="Next month" className="flex size-10 items-center justify-center rounded-full text-ink transition-colors duration-150 hover:bg-black/5">
              <ChevronRight size={20} />
            </button>
          </div>
        ) : null}
      </div>
      {choosingMonth ? (
        <div role="listbox" aria-label="Month" className="mt-2 grid grid-cols-3 gap-2 py-2">
          {months.map(({ y, m }) => {
            const on = y === month.y && m === month.m
            return (
              <button
                key={`${y}-${m}`}
                type="button"
                role="option"
                aria-selected={on}
                onClick={() => {
                  setMonth({ y, m })
                  setChoosingMonth(false)
                }}
                className={cn('h-9 rounded-full text-sm transition-colors duration-150', on ? 'bg-brand text-white' : 'text-ink hover:bg-black/5')}
              >
                {MONTH_NAMES[m]!.slice(0, 3)} {y}
              </button>
            )
          })}
        </div>
      ) : (
        <div role="grid" aria-label={`${MONTH_NAMES[month.m]} ${month.y}`} className="mt-2 grid grid-cols-7 justify-items-center gap-y-0.5">
          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
            <span key={i} className="flex size-10 items-center justify-center text-xs text-muted" aria-hidden>
              {d}
            </span>
          ))}
          {cells.map((key, i) => {
            if (!key) return <span key={`e${i}`} />
            const off = key < earliest || Boolean(isOff?.(key))
            const on = key === value
            return (
              <button
                key={key}
                type="button"
                role="gridcell"
                disabled={off}
                aria-selected={on}
                aria-label={key}
                onClick={() => onPick(key)}
                className={cn(
                  'flex size-9 items-center justify-center rounded-full text-[0.75rem] transition-colors duration-150',
                  on ? 'bg-brand font-medium text-white' : off ? 'text-black/38' : 'text-ink hover:bg-black/5',
                  key === today && !on && 'border border-black/60',
                )}
              >
                {Number(key.slice(8))}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
