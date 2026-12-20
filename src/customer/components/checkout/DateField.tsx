import { useState } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { CalendarDays } from 'lucide-react'
import { FloatingLabel } from '@/customer/components/item/OutlinedSelect'
import { MonthCalendar } from '@/customer/components/ui/MonthCalendar'
import { cn } from '@/lib/cn'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

interface DateFieldProps {
  today: string
  earliest: string
  value: string | null
  onChange: (day: string) => void
  isOff: (day: string) => boolean
  invalid?: boolean
  /** "Date" at checkout, "Event Date" on Get Quote. */
  label?: string
  /** Small print under the box instead of the weekday ("When is your event?"). */
  helper?: string
}

/** "Date *" with 📅: a calendar from the first possible day; shows "Nov 27, 2026" and the weekday under it. */
export function DateField({ today, earliest, value, onChange, isOff, invalid, label = 'Date', helper }: DateFieldProps) {
  const [open, setOpen] = useState(false)
  const [y, m, d] = (value ?? '').split('-').map(Number)
  const shown = value ? `${MONTHS[m! - 1]} ${d}, ${y}` : ''
  return (
    <div>
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger asChild>
          <button
            type="button"
            aria-label={`Choose ${label.toLowerCase()}${shown ? `, ${shown}` : ''}`}
            aria-invalid={invalid}
            className={cn(
              'relative flex h-14 w-full items-center rounded border bg-surface pr-12 pl-3.5 text-left text-base text-ink transition-colors duration-150',
              invalid ? 'border-danger' : open ? 'border-brand ring-1 ring-brand' : 'border-black/23 hover:border-ink',
            )}
          >
            <FloatingLabel label={label} required raised={Boolean(value) || open} focused={open} error={invalid} />
            <span className="truncate">{shown}</span>
            <CalendarDays size={22} className="absolute right-3 text-black/55" strokeWidth={1.5} aria-hidden />
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content align="start" sideOffset={6} collisionPadding={8} className="z-[60] rounded bg-surface p-3 shadow-[0_5px_5px_-3px_rgb(0_0_0/0.2),0_8px_10px_1px_rgb(0_0_0/0.14),0_3px_14px_2px_rgb(0_0_0/0.12)] outline-none">
            <MonthCalendar
              today={today}
              earliest={earliest}
              value={value}
              isOff={isOff}
              onPick={(day) => {
                onChange(day)
                setOpen(false)
              }}
            />
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {helper ? (
        <p className="mx-3.5 mt-[3px] text-xs leading-[1.66] tracking-[0.03333em] text-muted">{helper}</p>
      ) : value ? (
        <p className="mx-3.5 mt-[3px] text-xs text-muted">{WEEKDAYS[new Date(y!, m! - 1, d).getDay()]}</p>
      ) : null}
    </div>
  )
}
