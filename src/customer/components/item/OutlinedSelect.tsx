import { useId, useRef, useState, type ReactNode } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { Check, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/cn'

export interface SelectOption {
  value: string
  label: string
  description?: string
}

interface OutlinedSelectProps {
  label: string
  required?: boolean
  options: SelectOption[]
  value: string[]
  onChange: (value: string[]) => void
  /** More than 1: tick several (up to max); the list stays open. */
  max?: number
  error?: string | null
  /** For focusing the field after a failed Add to Cart. */
  fieldRef?: (el: HTMLButtonElement | null) => void
}

/** The site's outlined dropdown: floating label, the choice (or choices, one per line), ▾; a list with prices below. */
export function OutlinedSelect({ label, required, options, value, onChange, max = 1, error, fieldRef }: OutlinedSelectProps) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const list = useRef<HTMLUListElement>(null)
  const multiple = max > 1
  const shown = value.map((v) => options.find((o) => o.value === v)?.label ?? v)

  function toggle(v: string) {
    if (!multiple) {
      onChange([v])
      setOpen(false)
      return
    }
    if (value.includes(v)) onChange(value.filter((x) => x !== v))
    else if (value.length < max) onChange([...value, v])
  }

  return (
    <div>
      <Popover.Root
        open={open}
        onOpenChange={(o) => {
          setOpen(o)
          if (o) setActive(Math.max(0, options.findIndex((x) => x.value === value[0])))
        }}
      >
        <Popover.Trigger asChild>
          <button
            ref={fieldRef}
            type="button"
            id={id}
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${id}-error` : undefined}
            aria-label={`${label}${required ? ' (required)' : ''}${shown.length ? `: ${shown.join(', ')}` : ''}`}
            onKeyDown={(e) => {
              if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
                e.preventDefault()
                setOpen(true)
              }
            }}
            className={cn(
              'relative flex min-h-14 w-full items-center rounded border bg-surface py-3 pr-10 pl-3.5 text-left text-base text-ink transition-colors duration-150',
              error ? 'border-danger' : open ? 'border-brand ring-1 ring-brand' : 'border-black/23 hover:border-ink',
            )}
          >
            <FloatingLabel label={label} required={required} raised={shown.length > 0 || open} error={Boolean(error)} focused={open} />
            <span className={cn('min-w-0 flex-1', !multiple && 'truncate')}>
              {multiple ? shown.map((s) => <span key={s} className="block">{s}</span>) : shown[0]}
            </span>
            <ChevronDown size={20} className={cn('absolute right-3 text-black/55 transition-transform duration-200', open && 'rotate-180')} aria-hidden />
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={4}
            collisionPadding={8}
            onOpenAutoFocus={(e) => {
              e.preventDefault()
              list.current?.focus()
            }}
            className="z-[60] max-h-[min(24rem,var(--radix-popover-content-available-height))] w-[var(--radix-popover-trigger-width)] overflow-y-auto rounded bg-surface py-2 shadow-[0_5px_5px_-3px_rgb(0_0_0/0.2),0_8px_10px_1px_rgb(0_0_0/0.14),0_3px_14px_2px_rgb(0_0_0/0.12)] outline-none"
          >
            <ul
              ref={list}
              role="listbox"
              tabIndex={-1}
              aria-label={label}
              aria-multiselectable={multiple || undefined}
              aria-activedescendant={`${id}-opt-${active}`}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault()
                  setActive((i) => Math.min(options.length - 1, i + 1))
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault()
                  setActive((i) => Math.max(0, i - 1))
                } else if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  const o = options[active]
                  if (o) toggle(o.value)
                }
              }}
              className="outline-none"
            >
              {options.map((o, i) => {
                const on = value.includes(o.value)
                const full = multiple && !on && value.length >= max
                return (
                  <li
                    key={o.value}
                    id={`${id}-opt-${i}`}
                    role="option"
                    aria-selected={on}
                    aria-disabled={full || undefined}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => !full && toggle(o.value)}
                    className={cn(
                      'flex min-h-12 cursor-pointer items-center gap-3 px-4 py-1.5 text-base text-ink lg:min-h-9',
                      i === active && 'bg-black/5',
                      on && 'bg-brand/8',
                      full && 'cursor-not-allowed opacity-40',
                    )}
                  >
                    {multiple ? (
                      <span className={cn('flex size-[18px] shrink-0 items-center justify-center rounded-sm border-2', on ? 'border-brand bg-brand text-white' : 'border-black/55')} aria-hidden>
                        {on ? <Check size={14} strokeWidth={3} /> : null}
                      </span>
                    ) : null}
                    <span className="min-w-0">
                      {o.label}
                      {o.description ? <span className="block text-xs text-muted">{o.description}</span> : null}
                    </span>
                  </li>
                )
              })}
            </ul>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1 px-3.5 text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  )
}

/** The outlined field's label: inside while empty, raised onto the border when filled or open. */
export function FloatingLabel({ label, required, raised, error, focused }: { label: string; required?: boolean; raised: boolean; error?: boolean; focused?: boolean }) {
  return (
    <span
      className={cn(
        'pointer-events-none absolute left-2.5 bg-surface px-1 transition-all duration-150',
        raised ? '-top-2 text-xs leading-4' : 'top-4 text-base leading-[23px]',
        error ? 'text-danger' : focused ? 'text-brand' : 'text-muted',
      )}
      aria-hidden
    >
      {label}
      {required ? ' *' : ''}
    </span>
  )
}

/** A field that opens something else (the flavors-by-layer dialog) and shows what was picked, like the dropdown. */
export function OutlinedLink({ label, required, lines, onOpen, error, fieldRef }: { label: string; required?: boolean; lines: ReactNode[]; onOpen: () => void; error?: string | null; fieldRef?: (el: HTMLButtonElement | null) => void }) {
  const id = useId()
  return (
    <div>
      <button
        ref={fieldRef}
        type="button"
        onClick={onOpen}
        aria-haspopup="dialog"
        aria-label={`${label}${required ? ' (required)' : ''}${lines.length ? `: ${lines.join(', ')}` : ''}`}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className={cn(
          'relative flex min-h-14 w-full items-center rounded border bg-surface py-3 pr-10 pl-3.5 text-left text-base text-ink transition-colors duration-150',
          error ? 'border-danger' : 'border-black/23 hover:border-ink',
        )}
      >
        <FloatingLabel label={label} required={required} raised={lines.length > 0} error={Boolean(error)} />
        <span className="min-w-0 flex-1">{lines}</span>
        <ChevronDown size={20} className="absolute right-3 text-black/55" aria-hidden />
      </button>
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1 px-3.5 text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  )
}
