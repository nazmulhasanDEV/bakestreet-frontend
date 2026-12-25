import { useRef, useState, type KeyboardEvent } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { Check, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/cn'

export interface SelectOption {
  value: string
  /** The row's text in the menu. */
  label: string
  /** A second, smaller line in the menu (e.g. a store's city). */
  detail?: string
  /** What the field shows once picked (defaults to label). */
  selected?: string
  /** Shown greyed out and can't be picked. */
  disabled?: boolean
}

/**
 * Outlined dropdown with its label on the border, opening the same white menu as the other pickers.
 * Replaces the browser's own <select> so every list field looks and behaves alike.
 */
export function SelectField({
  id,
  label,
  required,
  options,
  value,
  onChange,
  error,
  disabled,
  loading,
  emptyText = 'Nothing to choose from',
}: {
  id: string
  label: string
  required?: boolean
  options: SelectOption[]
  value: string
  onChange: (value: string) => void
  error?: string
  disabled?: boolean
  loading?: boolean
  emptyText?: string
}) {
  const [open, setOpen] = useState(false)
  const list = useRef<HTMLUListElement>(null)
  const picked = options.find((o) => o.value === value)
  const floated = Boolean(picked) || open
  const twoLines = options.some((o) => o.detail)

  // Up / Down (and Home / End) move between the rows; Enter or Space picks one.
  function onListKey(e: KeyboardEvent<HTMLUListElement>) {
    const rows = [...(list.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])]
    const at = rows.indexOf(document.activeElement as HTMLButtonElement)
    const next = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: rows.length - 1 }[e.key]
    if (next === undefined) return
    e.preventDefault()
    rows[Math.max(0, Math.min(rows.length - 1, next))]?.focus()
  }

  return (
    <div>
      <Popover.Root open={open} onOpenChange={setOpen}>
        <div className="relative">
          <Popover.Trigger asChild>
            <button
              id={id}
              type="button"
              disabled={disabled || loading}
              aria-haspopup="listbox"
              aria-expanded={open}
              aria-label={`${label}${picked ? `: ${picked.selected ?? picked.label}` : ''}`}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? `${id}-error` : undefined}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                  e.preventDefault()
                  setOpen(true)
                }
              }}
              className={cn(
                'block h-14 w-full cursor-pointer truncate rounded border bg-surface pr-11 pl-3.5 text-left text-base text-text outline-none transition-colors duration-150 focus-visible:border-accent disabled:cursor-default disabled:opacity-60 md:text-sm lg:enabled:hover:border-text-faint',
                error ? 'border-danger' : open ? 'border-accent' : 'border-border',
                loading && 'cursor-progress',
              )}
            >
              {picked ? (picked.selected ?? picked.label) : null}
            </button>
          </Popover.Trigger>
          <span
            aria-hidden
            className={cn(
              'pointer-events-none absolute left-2.5 z-10 max-w-[calc(100%-3.5rem)] truncate bg-surface px-1 transition-all duration-150',
              floated ? '-top-2 text-[11px] leading-4' : 'top-1/2 -translate-y-1/2 text-sm',
              error ? 'text-danger' : open ? 'text-accent' : 'text-text-muted',
            )}
          >
            {label}
            {required ? ' *' : ''}
          </span>
          <ChevronDown
            size={20}
            aria-hidden
            className={cn('pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-text-muted transition-transform duration-200', open && 'rotate-180 text-accent')}
          />
        </div>
        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={4}
            collisionPadding={8}
            onOpenAutoFocus={(e) => {
              // Start on the picked row (or the first), so the keyboard carries on from there.
              e.preventDefault()
              const rows = list.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')
              const start = [...(rows ?? [])].find((r) => r.dataset.value === value) ?? rows?.[0]
              start?.focus()
              start?.scrollIntoView({ block: 'nearest' })
            }}
            className="z-[60] max-h-[min(20rem,var(--radix-popover-content-available-height))] w-[var(--radix-popover-trigger-width)] min-w-40 overflow-y-auto rounded bg-surface py-2 shadow-[0_5px_5px_-3px_rgb(0_0_0/0.2),0_8px_10px_1px_rgb(0_0_0/0.14),0_3px_14px_2px_rgb(0_0_0/0.12)] outline-none"
          >
            {options.length ? (
              <ul ref={list} role="listbox" aria-label={label} onKeyDown={onListKey}>
                {options.map((o) => {
                  const on = o.value === value
                  return (
                    <li key={o.value} role="option" aria-selected={on}>
                      <button
                        type="button"
                        data-value={o.value}
                        disabled={o.disabled}
                        onClick={() => {
                          onChange(o.value)
                          setOpen(false)
                        }}
                        className={cn(
                          'flex min-h-11 w-full items-center gap-3 px-4 text-left outline-none transition-colors duration-150 focus-visible:bg-black/5 active:bg-black/10 lg:min-h-10 lg:hover:bg-black/5',
                          twoLines ? 'py-2' : 'py-1.5',
                          on && 'bg-accent-tint focus-visible:bg-accent-tint lg:hover:bg-accent-tint',
                          o.disabled && 'cursor-default opacity-40 active:bg-transparent lg:hover:bg-transparent',
                        )}
                      >
                        <span className="min-w-0 flex-1">
                          <span className={cn('block text-base text-text md:text-sm', on && 'font-medium')}>{o.label}</span>
                          {o.detail ? <span className="block text-sm text-text-muted md:text-xs">{o.detail}</span> : null}
                        </span>
                        {on ? <Check size={18} className="shrink-0 text-accent" aria-hidden /> : null}
                      </button>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="px-4 py-2 text-sm text-text-muted">{emptyText}</p>
            )}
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
