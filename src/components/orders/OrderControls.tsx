import { useEffect, useRef, useState, type FormEvent, type ReactNode, type Ref } from 'react'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import * as Popover from '@radix-ui/react-popover'
import * as Tooltip from '@radix-ui/react-tooltip'
import { CalendarDays, Check, ChevronDown, CircleX, Info, List, ListFilter, Search, ShoppingBag } from 'lucide-react'
import { DateRangePicker } from '@/components/ui/DateRangePicker'
import { Skeleton } from '@/components/ui/Skeleton'
import { UnderlineTabs } from '@/components/ui/UnderlineTabs'
import { useOrderFilterOptions, useRangeDays, useUpcomingDays, type OrdersLayout } from '@/components/orders/useOrders'
import { cn } from '@/lib/cn'
import type { FilterOption, OrderFilters, OrdersView, RecentRange, UpcomingDay } from '@/types/orders'

// ───────────────────────── Tabs & layout toggle ─────────────────────────

const TABS: { value: OrdersView; label: string }[] = [
  { value: 'recent', label: 'Recent' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'canceled', label: 'Canceled' },
  { value: 'range', label: 'Date Range' },
]

export function OrdersTabs({ view, onChange }: { view: OrdersView; onChange: (view: OrdersView) => void }) {
  return <UnderlineTabs tabs={TABS} value={view} onChange={onChange} label="Order views" />
}

export function LayoutToggle({ layout, onChange }: { layout: OrdersLayout; onChange: (layout: OrdersLayout) => void }) {
  const options: { value: OrdersLayout; label: string; icon: ReactNode }[] = [
    { value: 'list', label: 'List view', icon: <List size={20} strokeWidth={1.75} /> },
    { value: 'cards', label: 'Card view', icon: <ShoppingBag size={20} strokeWidth={1.75} /> },
  ]
  return (
    <div className="flex overflow-hidden rounded border border-border-subtle bg-bg" role="group" aria-label="Layout">
      {options.map((o) => (
        <Tooltip.Root key={o.value}>
          <Tooltip.Trigger asChild>
            <button
              type="button"
              aria-label={o.label}
              aria-pressed={layout === o.value}
              onClick={() => onChange(o.value)}
              className={cn(
                'flex size-11 items-center justify-center transition-colors duration-150 lg:size-10',
                layout === o.value ? 'bg-accent-tint text-accent' : 'text-text-muted active:bg-black/5 lg:hover:bg-black/5',
              )}
            >
              {o.icon}
            </button>
          </Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content sideOffset={4} className="z-[70] rounded bg-text px-2 py-1 text-xs text-white">
              {o.label}
            </Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))}
    </div>
  )
}

// ───────────────────────── Info banner & range ─────────────────────────

export function InfoBanner({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex min-h-12 flex-wrap items-center justify-between gap-3 rounded bg-info-tint px-4 py-2 text-sm text-info">
      <p className="flex items-center gap-3">
        <Info size={18} className="shrink-0" aria-hidden />
        {children}
      </p>
      {action}
    </div>
  )
}

const RANGE_LABELS: Record<RecentRange, string> = { today: 'Today', '1d': '1 Day', '2d': '2 Days', '3d': '3 Days' }

export function RangeSelect({ value, onChange }: { value: RecentRange; onChange: (value: RecentRange) => void }) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        aria-label={`Range: ${RANGE_LABELS[value]}`}
        className="group flex min-h-11 w-28 items-center justify-between rounded-t border-b border-text-muted bg-black/5 px-3 py-1 text-left text-text transition-colors duration-150 data-[state=open]:border-accent lg:hover:bg-black/10"
      >
        <span>
          <span className="block text-[11px] leading-3 text-text-muted">Range</span>
          <span className="block text-base leading-5">{RANGE_LABELS[value]}</span>
        </span>
        <ChevronDown size={16} className="text-text-muted transition-transform duration-200 group-data-[state=open]:rotate-180" aria-hidden />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={4} className="z-[60] min-w-[300px] rounded bg-surface py-2 shadow-lg">
          <DropdownMenu.RadioGroup value={value} onValueChange={(v) => onChange(v as RecentRange)}>
            {(Object.keys(RANGE_LABELS) as RecentRange[]).map((r) => (
              <DropdownMenu.RadioItem
                key={r}
                value={r}
                className="flex h-11 items-center px-4 text-base text-text outline-none data-[highlighted]:bg-black/5 data-[state=checked]:bg-accent-tint/60"
              >
                {RANGE_LABELS[r]}
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

// ───────────────────────── Filter chips ─────────────────────────

const FILTER_LABELS: Record<keyof OrderFilters, string> = {
  type: 'Type',
  fulfillment: 'Fulfillment',
  store: 'Store',
  status: 'Status',
}

interface FilterChipsProps {
  filters: OrderFilters
  keys: (keyof OrderFilters)[]
  onChange: (key: keyof OrderFilters, values: string[]) => void
  /** More chips after these. */
  children?: ReactNode
}

export function FilterChips({ filters, keys, onChange, children }: FilterChipsProps) {
  const { data: options } = useOrderFilterOptions()
  const optionsFor = (key: keyof OrderFilters): FilterOption[] =>
    options ? { type: options.types, fulfillment: options.fulfillments, store: options.stores, status: options.statuses }[key] : []

  return (
    <div className="flex items-center gap-3 rounded bg-surface px-3 py-3">
      <ListFilter size={18} className="shrink-0 text-text-faint" aria-hidden />
      <div className="-my-1 flex min-w-0 flex-1 gap-3 overflow-x-auto py-1" role="group" aria-label="Filters">
        {keys.map((key) => (
          <FilterChip key={key} label={FILTER_LABELS[key]} options={optionsFor(key)} selected={filters[key]} onChange={(values) => onChange(key, values)} />
        ))}
        {children}
      </div>
    </div>
  )
}

/** One filter: a chip that opens a list to pick from, and clears with its ×. No options = still loading. */
export function FilterChip({ label, options: opts, selected, onChange }: { label: string; options: FilterOption[]; selected: string[]; onChange: (values: string[]) => void }) {
  const labels = selected.map((v) => opts.find((o) => o.value === v)?.label ?? v)
  const summary = labels.length > 1 ? `${labels[0]} +${labels.length - 1}` : labels[0]
  return (
    <div className="flex shrink-0 items-center rounded-full bg-border-subtle">
      <DropdownMenu.Root>
        <DropdownMenu.Trigger
          aria-label={`${label} filter${labels.length ? `: ${labels.join(', ')}` : ''}`}
          className={cn(
            'flex h-11 items-center rounded-full px-3 text-xs font-medium whitespace-nowrap text-text transition-colors duration-150 lg:h-8 lg:hover:bg-black/5',
            selected.length > 0 && 'pr-1.5',
          )}
        >
          {label}
          {summary ? (
            <>
              <span className="mx-1.5 text-text-faint">|</span>
              <span className="font-normal text-accent">{summary}</span>
            </>
          ) : null}
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content align="start" sideOffset={4} className="z-[60] min-w-60 rounded bg-surface py-2 shadow-lg">
            {opts.length === 0 ? (
              <div className="space-y-2 px-4 py-2" aria-label="Loading options">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-4 w-24" />
              </div>
            ) : (
              opts.map((o) => {
                const checked = selected.includes(o.value)
                return (
                  <DropdownMenu.CheckboxItem
                    key={o.value}
                    checked={checked}
                    // Stay open so several options can be picked.
                    onSelect={(e) => e.preventDefault()}
                    onCheckedChange={(on) =>
                      onChange(on ? [...selected, o.value] : selected.filter((v) => v !== o.value))
                    }
                    className="flex h-11 items-center gap-3 px-4 text-base text-text outline-none data-[highlighted]:bg-black/5"
                  >
                    <span className="flex size-4 items-center justify-center" aria-hidden>
                      {checked ? <Check size={16} className="text-accent" /> : null}
                    </span>
                    {o.label}
                  </DropdownMenu.CheckboxItem>
                )
              })
            )}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      {selected.length > 0 ? (
        <button
          type="button"
          onClick={() => onChange([])}
          aria-label={`Clear ${label} filter`}
          className="mr-0.5 flex size-11 items-center justify-center rounded-full text-text-faint transition-colors duration-150 active:text-text lg:size-7 lg:hover:text-text-muted"
        >
          <CircleX size={18} className="fill-text-faint text-border-subtle" />
        </button>
      ) : null}
    </div>
  )
}

// ───────────────────────── Upcoming days strip ─────────────────────────

const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short' })
const monthDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: '2-digit' })
const compactMoney = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })

function parseDay(key: string) {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number]
  return new Date(y, m - 1, d)
}

interface UpcomingDaysProps {
  filters: OrderFilters
  selected: string | undefined
  onSelect: (date: string) => void
  /** Called with the first day once loaded, so the list knows which day to show. */
  onDefault: (date: string | null) => void
}

export function UpcomingDays({ filters, selected, onSelect, onDefault }: UpcomingDaysProps) {
  const { data, isPending, isError, refetch } = useUpcomingDays(filters)
  const selectedRef = useRef<HTMLButtonElement>(null)
  const days = data?.days ?? []
  const firstDay = days[0]?.date ?? null
  const active = selected && days.some((d) => d.date === selected) ? selected : firstDay

  useEffect(() => {
    if (data) onDefault(active)
  }, [data, active, onDefault])

  useEffect(() => {
    selectedRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [active])

  if (isPending) {
    return (
      <div className="flex gap-2 overflow-hidden rounded bg-surface p-3" aria-busy="true" aria-label="Loading upcoming days">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-[88px] w-[100px] shrink-0 rounded" />
        ))}
      </div>
    )
  }
  if (isError && !data) {
    return (
      <div role="alert" className="flex items-center justify-between rounded bg-surface p-4 text-sm text-text-muted">
        Couldn't load upcoming days.
        <button type="button" onClick={() => refetch()} className="min-h-11 px-3 font-medium text-accent underline underline-offset-4">
          Retry
        </button>
      </div>
    )
  }
  if (days.length === 0) return null

  return <DayCards label="Upcoming days" days={days} active={active} activeRef={selectedRef} onSelect={onSelect} />
}

/** A row of day cards: weekday, date, "#orders $total". */
function DayCards({
  label,
  days,
  active,
  activeRef,
  onSelect,
}: {
  label: string
  days: UpcomingDay[]
  active: string | null | undefined
  activeRef?: Ref<HTMLButtonElement>
  onSelect: (day: string) => void
}) {
  return (
    <div className="rounded bg-surface p-2.5">
      <div className="flex snap-x gap-2.5 overflow-x-auto pb-2" role="listbox" aria-label={label}>
        {days.map((day) => {
          const date = parseDay(day.date)
          const isActive = day.date === active
          return (
            <button
              key={day.date}
              ref={isActive ? activeRef : undefined}
              type="button"
              role="option"
              aria-selected={isActive}
              onClick={() => onSelect(day.date)}
              className={cn(
                'flex min-w-[100px] shrink-0 snap-start flex-col items-center rounded border px-2 py-2 transition-colors duration-150',
                isActive ? 'border-accent bg-accent-tint' : 'border-border active:bg-black/5 lg:hover:border-text-faint',
              )}
            >
              <span className="text-base font-semibold text-text">{weekday.format(date)}</span>
              <span className="text-xs tracking-wider text-text-muted uppercase">{monthDay.format(date)}</span>
              <span className="mt-2 flex gap-2 text-xs text-text tabular">
                <span>#{day.count}</span>
                <span>{compactMoney.format(day.total / 100)}</span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

interface RangeDaysProps {
  from: string
  to: string
  filters: OrderFilters
  /** The day the list is narrowed to, if any. */
  selected: string | undefined
  /** A day to narrow the list to; null shows the whole range again. */
  onSelect: (day: string | null) => void
}

/** Date Range tab: the days in the range with their order count and total. A card narrows the list to that day (again: whole range). */
export function RangeDays({ from, to, filters, selected, onSelect }: RangeDaysProps) {
  const { data, isPending, isError, refetch } = useRangeDays(from, to, filters)
  if (isPending) {
    return (
      <div className="flex gap-2.5 overflow-hidden rounded bg-surface p-2.5" aria-busy="true" aria-label="Loading days">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-[88px] w-[100px] shrink-0 rounded" />
        ))}
      </div>
    )
  }
  if (isError && !data) {
    return (
      <div role="alert" className="flex items-center justify-between rounded bg-surface p-4 text-sm text-text-muted">
        Couldn't load the days in this range.
        <button type="button" onClick={() => refetch()} className="min-h-11 px-3 font-medium text-accent underline underline-offset-4">
          Retry
        </button>
      </div>
    )
  }
  if (data.days.length === 0) return null
  return <DayCards label="Days in range" days={data.days} active={selected} onSelect={(d) => onSelect(d === selected ? null : d)} />
}

// ───────────────────────── Date range form ─────────────────────────

interface DateRangeFormProps {
  from?: string
  to?: string
  onSearch: (from: string, to: string) => void
  /** What's being searched, for the button's label ("orders", "quotes"). */
  noun?: string
  /** Centers the fields in the card (Planner pages). */
  centered?: boolean
  /** Grey underlined fields on the page itself, without the white card (Production). */
  filled?: boolean
  /** Dates with a time: YYYY-MM-DDTHH:mm. */
  withTime?: boolean
}

const MAX_RANGE_DAYS = 366
const fieldDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
const formatDayShort = (key: string) => fieldDay.format(parseDay(key))

export function DateRangeForm({ from, to, onSearch, noun = 'orders', centered = false, filled = false, withTime = false }: DateRangeFormProps) {
  const [values, setValues] = useState({ from: from ?? '', to: to ?? '' })
  const [fieldErrors, setErrors] = useState<Record<string, string>>({})

  const [open, setOpen] = useState(false)

  function check(from: string, to: string) {
    const next: Record<string, string> = {}
    if (!from) next.from = 'From date is required.'
    if (!to) next.to = 'To date is required.'
    if (from && to && from > to) next.to = 'To date must be on or after the from date.'
    else if (from && to && (parseDay(to.slice(0, 10)).getTime() - parseDay(from.slice(0, 10)).getTime()) / 86_400_000 > MAX_RANGE_DAYS) {
      next.to = 'Choose a range of one year or less.'
    }
    setErrors(next)
    return Object.keys(next).length === 0
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    if (check(values.from, values.to)) onSearch(values.from, values.to)
  }

  /** A range from the calendar searches straight away: no extra tap on Search. */
  function pick(from: string, to: string) {
    setValues({ from, to })
    setOpen(false)
    if (check(from, to)) onSearch(from, to)
  }

  const fieldBox = (name: 'from' | 'to') =>
    cn(
      'h-14 w-full px-3.5 pt-4 text-base text-text outline-none transition-colors duration-150 focus:border-accent',
      filled ? 'rounded-t border-b bg-black/5 lg:hover:bg-black/10' : 'rounded border bg-surface lg:hover:border-text-faint',
      fieldErrors[name] ? 'border-danger' : filled ? 'border-text-muted' : 'border-border',
    )

  const error = (name: 'from' | 'to') =>
    fieldErrors[name] ? (
      <p id={`range-${name}-error`} className="mt-1 text-xs text-danger">
        {fieldErrors[name]}
      </p>
    ) : null

  const field = (name: 'from' | 'to', label: string) =>
    withTime ? (
      <div className="flex-1 sm:max-w-64">
        <label className="relative block">
          <span className="pointer-events-none absolute top-1.5 left-3.5 text-[11px] text-text-muted">
            {label} <span aria-hidden>*</span>
          </span>
          <input
            type="datetime-local"
            required
            value={values[name]}
            onChange={(e) => setValues((v) => ({ ...v, [name]: e.target.value }))}
            aria-invalid={Boolean(fieldErrors[name])}
            aria-describedby={fieldErrors[name] ? `range-${name}-error` : undefined}
            className={fieldBox(name)}
          />
        </label>
        {error(name)}
      </div>
    ) : (
      <div className="flex-1 sm:max-w-56">
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-invalid={Boolean(fieldErrors[name])}
          aria-describedby={fieldErrors[name] ? `range-${name}-error` : undefined}
          onClick={() => setOpen(true)}
          className={cn(fieldBox(name), 'relative flex cursor-pointer items-center justify-between gap-2 text-left focus-visible:border-accent')}
        >
          <span className="pointer-events-none absolute top-1.5 left-3.5 text-[11px] text-text-muted">
            {label} <span aria-hidden>*</span>
          </span>
          <span className={cn('truncate', !values[name] && 'text-text-faint')}>{values[name] ? formatDayShort(values[name]) : 'Choose a day'}</span>
          <CalendarDays size={20} className="shrink-0 text-text-muted" aria-hidden />
        </button>
        {error(name)}
      </div>
    )

  const fields = (
    <>
      {field('from', 'From Date')}
      {field('to', 'To Date')}
    </>
  )

  return (
    <form onSubmit={submit} noValidate className={cn('flex flex-col gap-3 sm:flex-row sm:items-start', !filled && 'rounded bg-surface p-4 sm:gap-0', centered && 'sm:justify-center')}>
      {withTime ? (
        fields
      ) : (
        <Popover.Root open={open} onOpenChange={setOpen}>
          <Popover.Anchor asChild>
            <div className={cn('flex flex-col gap-3 sm:flex-1 sm:flex-row sm:items-start', filled ? 'sm:max-w-[28.75rem]' : 'sm:max-w-[28rem] sm:gap-0')}>{fields}</div>
          </Popover.Anchor>
          <Popover.Portal>
            <Popover.Content
              align="start"
              sideOffset={6}
              collisionPadding={8}
              aria-label="Choose dates"
              className="z-[60] w-[calc(100vw-16px)] max-w-[400px] rounded bg-surface p-3 shadow-[0_5px_5px_-3px_rgb(0_0_0/0.2),0_8px_10px_1px_rgb(0_0_0/0.14),0_3px_14px_2px_rgb(0_0_0/0.12)] outline-none lg:w-auto lg:max-w-none lg:p-4"
            >
              <DateRangePicker from={values.from} to={values.to} onPick={pick} />
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      )}
      <button
        type="submit"
        aria-label={`Search ${noun} in this date range`}
        className="flex h-14 items-center justify-center gap-2 rounded bg-accent px-5 text-white shadow-md transition-colors duration-150 active:bg-accent-hover sm:ml-1 lg:hover:bg-accent-hover"
      >
        <Search size={20} />
        <span className="sm:hidden">Search</span>
      </button>
    </form>
  )
}
