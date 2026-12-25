import { useState } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { CalendarDays } from 'lucide-react'
import { MonthCalendar } from '@/components/ui/MonthCalendar'
import { cn } from '@/lib/cn'
import { bakeryDay } from '@/lib/time'

const shown = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })

/**
 * Outlined date field (label on the border once filled) that opens the app's own month calendar, instead of the
 * browser's date picker, so it looks the same everywhere. `value` is YYYY-MM-DD ('' when empty).
 */
export function DateField({
  id,
  label,
  required,
  value,
  onChange,
  min = bakeryDay(),
  error,
  clearable = true,
}: {
  id: string
  label: string
  required?: boolean
  value: string
  onChange: (day: string) => void
  /** First day that can be picked (YYYY-MM-DD); today by default. */
  min?: string
  error?: string
  /** Show "Clear" in the calendar. */
  clearable?: boolean
}) {
  const [open, setOpen] = useState(false)
  const floated = Boolean(value) || open
  const today = bakeryDay()
  const pick = (day: string) => {
    onChange(day)
    setOpen(false)
  }

  return (
    <div>
      <Popover.Root open={open} onOpenChange={setOpen}>
        <div className="relative">
          <Popover.Trigger asChild>
            <button
              id={id}
              type="button"
              aria-haspopup="dialog"
              aria-label={`${label}${value ? `: ${shown.format(new Date(`${value}T00:00`))}` : ''}`}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? `${id}-error` : undefined}
              className={cn(
                'block h-14 w-full cursor-pointer truncate rounded border bg-surface pr-11 pl-3.5 text-left text-base text-text tabular outline-none transition-colors duration-150 focus-visible:border-accent md:text-sm lg:hover:border-text-faint',
                error ? 'border-danger' : open ? 'border-accent' : 'border-border',
              )}
            >
              {value ? shown.format(new Date(`${value}T00:00`)) : null}
            </button>
          </Popover.Trigger>
          <span
            aria-hidden
            className={cn(
              'pointer-events-none absolute left-2.5 z-10 bg-surface px-1 transition-all duration-150',
              floated ? '-top-2 text-[11px] leading-4' : 'top-1/2 -translate-y-1/2 text-sm',
              error ? 'text-danger' : open ? 'text-accent' : 'text-text-muted',
            )}
          >
            {label}
            {required ? ' *' : ''}
          </span>
          <CalendarDays size={20} aria-hidden className={cn('pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 transition-colors duration-150', open ? 'text-accent' : 'text-text-muted')} />
        </div>
        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={4}
            collisionPadding={8}
            aria-label={`Choose ${label.toLowerCase()}`}
            className="z-[60] w-[min(22rem,calc(100vw-1rem))] rounded bg-surface px-3 pt-1 pb-2 shadow-[0_5px_5px_-3px_rgb(0_0_0/0.2),0_8px_10px_1px_rgb(0_0_0/0.14),0_3px_14px_2px_rgb(0_0_0/0.12)] outline-none"
          >
            {/* Keyed so reopening starts on the chosen month. */}
            <MonthCalendar key={`${open}-${value}`} value={value || null} onChange={pick} min={min} label={label} yearPicker bordered={false} />
            <div className="flex items-center justify-between border-t border-border-subtle pt-2">
              {clearable && value ? (
                <button
                  type="button"
                  onClick={() => pick('')}
                  className="min-h-11 rounded px-3 text-sm font-medium tracking-wide text-text-muted uppercase transition-colors duration-150 active:bg-black/10 lg:min-h-9 lg:hover:bg-black/5"
                >
                  Clear
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={() => pick(today)}
                disabled={today < min}
                className="min-h-11 rounded px-3 text-sm font-medium tracking-wide text-accent uppercase transition-colors duration-150 enabled:active:bg-accent-tint disabled:opacity-40 lg:min-h-9 lg:enabled:hover:bg-accent-tint"
              >
                Today
              </button>
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  )
}
