import { useState } from 'react'
import { ChevronLeft, ChevronRight, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/cn'
import { dayKeyOf, atBakery, bakeryDay } from '@/lib/time'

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
  /** Days (YYYY-MM-DD) that can't be picked, e.g. ones already added. */
  disabledDays?: string[]
  /** The month title opens a year list (▾), as in MUI's date picker. */
  yearPicker?: boolean
  /** Card outline from sm up (off when the calendar already sits in a dialog). */
  bordered?: boolean
}

const YEARS_AHEAD = 5

/** A month grid: past days disabled, today circled, the chosen day filled. */
export function MonthCalendar({ value, onChange, min, label, disabledDays, yearPicker, bordered = true }: MonthCalendarProps) {
  const today = bakeryDay()
  const start = value ? new Date(`${value}T00:00`) : atBakery()
  const [month, setMonth] = useState(() => new Date(start.getFullYear(), start.getMonth(), 1))
  const [pickingYear, setPickingYear] = useState(false)
  const minDate = new Date(`${min}T00:00`)
  const atMinMonth = month.getFullYear() === minDate.getFullYear() && month.getMonth() <= minDate.getMonth()

  const leading = month.getDay()
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const cells: (Date | null)[] = [...Array.from({ length: leading }, () => null), ...Array.from({ length: daysInMonth }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1))]

  const navButton =
    'flex size-11 items-center justify-center rounded-full text-text transition-colors duration-150 enabled:active:bg-black/10 disabled:text-text-faint lg:size-9 lg:enabled:hover:bg-black/5'

  return (
    <div className={cn('rounded py-2', bordered && 'sm:border sm:border-border-subtle sm:px-5 sm:py-4')}>
      <div className="flex items-center justify-between">
        {yearPicker ? (
          <button
            type="button"
            aria-expanded={pickingYear}
            aria-label={`${monthTitle.format(month)}, ${pickingYear ? 'back to days' : 'choose year'}`}
            onClick={() => setPickingYear((v) => !v)}
            className="flex min-h-11 items-center gap-1 rounded px-2 text-base font-medium text-text transition-colors duration-150 active:bg-black/10 lg:min-h-9 lg:hover:bg-black/5"
          >
            <span aria-live="polite">{monthTitle.format(month)}</span>
            <ChevronDown size={18} className={cn('text-text-muted transition-transform duration-200', pickingYear && 'rotate-180')} aria-hidden />
          </button>
        ) : (
          <p className="text-base font-semibold text-text" aria-live="polite">
            {monthTitle.format(month)}
          </p>
        )}
        <div className={cn('flex', pickingYear && 'invisible')}>
          <button type="button" aria-label="Previous month" disabled={atMinMonth} onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} className={navButton}>
            <ChevronLeft size={18} />
          </button>
          <button type="button" aria-label="Next month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} className={navButton}>
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
      {pickingYear ? (
        <div role="group" aria-label="Year" className="mt-2 grid grid-cols-3 gap-2 py-2">
          {Array.from({ length: YEARS_AHEAD + 1 }, (_, i) => minDate.getFullYear() + i).map((year) => {
            const on = year === month.getFullYear()
            return (
              <button
                key={year}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  // Keep the month, but never land before the first allowed month.
                  const next = new Date(year, month.getMonth(), 1)
                  setMonth(next < new Date(minDate.getFullYear(), minDate.getMonth(), 1) ? new Date(minDate.getFullYear(), minDate.getMonth(), 1) : next)
                  setPickingYear(false)
                }}
                className={cn('h-11 rounded-full text-base tabular transition-colors duration-150 lg:h-9', on ? 'bg-accent text-white' : 'text-text active:bg-black/10 lg:hover:bg-black/5')}
              >
                {year}
              </button>
            )
          })}
        </div>
      ) : (
        <div role="grid" aria-label={label} className="mt-2 grid grid-cols-7 text-center">
          {WEEKDAYS.map((d, i) => (
            <span key={i} role="columnheader" className="py-2 text-xs text-text-muted" aria-hidden>
              {d}
            </span>
          ))}
          {cells.map((date, i) => {
            if (!date) return <span key={`blank-${i}`} aria-hidden />
            const key = dayKeyOf(date)
            const past = key < min || Boolean(disabledDays?.includes(key))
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
                    selected ? 'bg-accent text-white' : cn('text-text enabled:active:bg-black/10 lg:enabled:hover:bg-black/5', key === today && 'border border-text'),
                  )}
                >
                  {date.getDate()}
                </button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
