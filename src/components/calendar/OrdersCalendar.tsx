import { useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, ShoppingBag } from 'lucide-react'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'
import { formatDollars } from '@/lib/money'
import { dayKeyOf, bakeryDay } from '@/lib/time'
import type { UpcomingDay } from '@/types/orders'

const monthTitle = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' })
const fullDay = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

interface OrdersCalendarProps {
  /** First day of the month shown. */
  month: Date
  onMonthChange: (month: Date) => void
  /** Orders and sales per day (days without orders are left out); undefined while loading. */
  days: UpcomingDay[] | undefined
  /** YYYY-MM-DD */
  selected: string
  onSelect: (day: string) => void
}

/** A month of orders: each day with its order count and sales. Past days are grey, today onwards white and green. */
export function OrdersCalendar({ month, onMonthChange, days, selected, onSelect }: OrdersCalendarProps) {
  const [pickingMonth, setPickingMonth] = useState(false)
  const today = bakeryDay()
  const byDay = new Map(days?.map((d) => [d.date, d]))

  const year = month.getFullYear()
  const daysInMonth = new Date(year, month.getMonth() + 1, 0).getDate()
  const cells: (Date | null)[] = [
    ...Array.from({ length: month.getDay() }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(year, month.getMonth(), i + 1)),
  ]

  const navButton =
    'flex size-11 items-center justify-center rounded-full text-text transition-colors duration-150 active:bg-black/10 lg:size-9 lg:hover:bg-black/5'

  return (
    <section aria-label="Orders by day">
      <div className="flex items-center justify-between sm:px-3">
        <button
          type="button"
          aria-expanded={pickingMonth}
          aria-label={`${monthTitle.format(month)}, ${pickingMonth ? 'back to days' : 'choose month'}`}
          onClick={() => setPickingMonth((v) => !v)}
          className="flex min-h-11 items-center gap-2 rounded px-2 text-base font-semibold text-text transition-colors duration-150 active:bg-black/10 lg:hover:bg-black/5"
        >
          <span aria-live="polite">{monthTitle.format(month)}</span>
          <ChevronDown size={18} className={cn('text-text-muted transition-transform duration-200', pickingMonth && 'rotate-180')} aria-hidden />
        </button>
        <div className={cn('flex gap-1', pickingMonth && 'invisible')}>
          <button type="button" aria-label="Previous month" onClick={() => onMonthChange(new Date(year, month.getMonth() - 1, 1))} className={navButton}>
            <ChevronLeft size={20} />
          </button>
          <button type="button" aria-label="Next month" onClick={() => onMonthChange(new Date(year, month.getMonth() + 1, 1))} className={navButton}>
            <ChevronRight size={20} />
          </button>
        </div>
      </div>

      {pickingMonth ? (
        <div role="group" aria-label="Month" className="mt-2 grid max-w-[22rem] grid-cols-3 justify-items-center gap-y-4">
          {MONTHS.map((name, m) => (
            <button
              key={name}
              type="button"
              aria-pressed={m === month.getMonth()}
              onClick={() => {
                onMonthChange(new Date(year, m, 1))
                setPickingMonth(false)
              }}
              className={cn('h-11 w-20 rounded-full text-lg transition-colors duration-150 lg:h-10', m === month.getMonth() ? 'bg-accent text-white' : 'text-text active:bg-black/10 lg:hover:bg-black/5')}
            >
              {name}
            </button>
          ))}
        </div>
      ) : (
        <div className="mt-1 border border-border-subtle" aria-busy={days === undefined}>
          <div className="grid grid-cols-7 divide-x divide-border-subtle border-b border-border-subtle text-center" aria-hidden>
            {WEEKDAYS.map((d, i) => (
              <span key={i} className="py-2.5 text-xs font-medium text-text-muted">
                {d}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-0.5 p-0.5">
            {cells.map((date, i) => {
              if (!date) return <span key={`blank-${i}`} aria-hidden />
              const key = dayKeyOf(date)
              const past = key < today
              const day = byDay.get(key)
              const orders = day ? `${day.count} ${day.count === 1 ? 'order' : 'orders'}, ${formatDollars(day.total)}` : 'no orders'
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={key === selected}
                  aria-label={`${fullDay.format(date)}${key === today ? ' (today)' : ''}${days ? `: ${orders}` : ''}`}
                  onClick={() => onSelect(key)}
                  className={cn(
                    'flex min-h-[4.5rem] min-w-0 flex-col items-center justify-between gap-1 pt-1.5 transition-colors duration-150 focus-visible:z-10 active:bg-black/10 md:min-h-[5.75rem]',
                    past ? 'lg:hover:bg-black/5' : 'bg-surface lg:hover:bg-success-tint/50',
                  )}
                >
                  {/* The day listed under the calendar. */}
                  <span className={cn('flex size-7 items-center justify-center rounded-full text-sm font-medium tabular', key === selected ? 'bg-accent text-white' : 'text-text')}>{date.getDate()}</span>
                  {days === undefined ? (
                    <Skeleton className="h-8 w-full rounded-none md:h-6" />
                  ) : day ? (
                    <span
                      className={cn(
                        'flex w-full min-w-0 flex-col items-center justify-center py-1 text-[10px] leading-3 text-text-muted tabular md:flex-row md:gap-x-2.5 md:text-xs md:leading-4',
                        past ? 'bg-border-subtle' : 'bg-success-tint',
                      )}
                    >
                      <span className="flex items-center gap-1.5">
                        <ShoppingBag size={14} strokeWidth={1.75} className="hidden shrink-0 xl:block" aria-hidden />#{day.count}
                      </span>
                      <span>{formatDollars(day.total)}</span>
                    </span>
                  ) : null}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </section>
  )
}
