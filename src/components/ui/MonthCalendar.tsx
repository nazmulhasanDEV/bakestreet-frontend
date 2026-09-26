import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/cn'
import { dayKeyOf } from '@/lib/time'


const monthTitle = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' })
const fullDay = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

interface MonthCalendarProps {
  /** YYYY-MM-DD */
  value: string | null
  onChange: (day: string) => void
  /** Days before this (YYYY-MM-DD) can't be picked. */
  min: string
  label: string
}

/** A month grid: past days disabled, today circled, the chosen day filled. */
export function MonthCalendar({ value, onChange, min, label }: MonthCalendarProps) {
  const today = dayKeyOf(new Date())
  const start = value ? new Date(`${value}T00:00`) : new Date()
  const [month, setMonth] = useState(() => new Date(start.getFullYear(), start.getMonth(), 1))
  const minDate = new Date(`${min}T00:00`)
  const atMinMonth = month.getFullYear() === minDate.getFullYear() && month.getMonth() <= minDate.getMonth()

  const leading = month.getDay()
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const cells: (Date | null)[] = [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1)),
  ]

  const navButton =
    'flex size-11 items-center justify-center rounded-full text-text transition-colors duration-150 enabled:active:bg-black/10 disabled:text-text-faint lg:size-9 lg:enabled:hover:bg-black/5'

  return (
    <div className="rounded py-2 sm:border sm:border-border-subtle sm:px-5 sm:py-4">
      <div className="flex items-center justify-between">
        <p className="text-base font-semibold text-text" aria-live="polite">
          {monthTitle.format(month)}
        </p>
        <div className="flex">
          <button
            type="button"
            aria-label="Previous month"
            disabled={atMinMonth}
            onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
            className={navButton}
          >
            <ChevronLeft size={18} />
          </button>
          <button type="button" aria-label="Next month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} className={navButton}>
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
      <div role="grid" aria-label={label} className="mt-2 grid grid-cols-7 text-center">
        {WEEKDAYS.map((d, i) => (
          <span key={i} role="columnheader" className="py-2 text-xs text-text-muted" aria-hidden>
            {d}
          </span>
        ))}
        {cells.map((date, i) => {
          if (!date) return <span key={`blank-${i}`} aria-hidden />
          const key = dayKeyOf(date)
          const past = key < min
          const selected = key === value
          return (
            <div key={key} role="gridcell" className="flex justify-center py-0.5">
              <button
                type="button"
                disabled={past}
                aria-pressed={selected}
                aria-label={`${fullDay.format(date)}${key === today ? ' (today)' : ''}`}
                onClick={() => onChange(key)}
                className={cn(
                  'flex size-11 items-center justify-center rounded-full text-base tabular transition-colors duration-150 disabled:cursor-not-allowed disabled:text-text-faint',
                  selected
                    ? 'bg-accent text-white'
                    : cn('text-text enabled:active:bg-black/10 lg:enabled:hover:bg-black/5', key === today && 'border border-text'),
                )}
              >
                {date.getDate()}
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
