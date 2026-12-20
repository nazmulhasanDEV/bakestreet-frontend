import { useEffect, useId, useRef, useState } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { Loader2, Plus, X } from 'lucide-react'
import { cn } from '@/lib/cn'

interface SizeComboboxProps {
  label: string
  value: string
  onChange: (value: string) => void
  options: string[]
  loading?: boolean
  required?: boolean
  error?: string | null
  /** Shown under the field when there's no error. */
  hint?: string
  /** Offer "+ Add “typed text”" when nothing matches it exactly; the parent saves it and fills the field. */
  onCreate?: (name: string) => void
  /** The size being added (shown as "Adding…" until it's saved). */
  creating?: string | null
}

/**
 * Variant Details → Size: a text field with the user's sizes in a list below it. Typing narrows the list
 * (names starting with the text first, then the rest that contain it); text that matches no size exactly can be
 * added with the "+ Add “…”" row at the end. Keyboard: ↑ ↓ pick a row, Enter takes it (Enter with no row picked
 * confirms the dialog), Escape closes the list. The list sits in a portal so the small dialog doesn't cut it off.
 */
export function SizeCombobox({ label, value, onChange, options, loading, required, error, hint, onCreate, creating }: SizeComboboxProps) {
  const id = useId()
  const listId = `${id}-list`
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const [open, setOpen] = useState(false)
  const [focused, setFocused] = useState(false)
  // -1: no row picked yet.
  const [active, setActive] = useState(-1)

  const q = value.trim().toLowerCase()
  const shown = q ? [...options.filter((o) => o.toLowerCase().startsWith(q)), ...options.filter((o) => !o.toLowerCase().startsWith(q) && o.toLowerCase().includes(q))] : options
  const floated = focused || Boolean(value)
  const typed = value.trim()
  const canCreate = Boolean(onCreate) && Boolean(typed) && !options.some((o) => o.toLowerCase() === typed.toLowerCase()) && !creating
  // The "+ Add" row comes last, after the matches.
  const rows = shown.length + (canCreate ? 1 : 0)

  useEffect(() => {
    if (open && active >= 0) listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [open, active])

  function pick(option: string) {
    onChange(option)
    setOpen(false)
    setActive(-1)
  }

  function create() {
    if (!canCreate) return
    onCreate!(typed)
    setOpen(false)
    setActive(-1)
  }

  return (
    <div>
      <Popover.Root open={open && (loading || rows > 0 || Boolean(creating))} onOpenChange={setOpen}>
        <Popover.Anchor asChild>
          <div className="relative">
            <input
              ref={inputRef}
              id={id}
              role="combobox"
              autoComplete="off"
              aria-expanded={open}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={open && active >= 0 ? `${id}-opt-${active}` : undefined}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
              value={value}
              onChange={(e) => {
                onChange(e.target.value)
                setOpen(true)
                setActive(-1)
              }}
              onFocus={() => {
                setFocused(true)
                setOpen(true)
              }}
              onBlur={() => {
                setFocused(false)
                setOpen(false)
                setActive(-1)
              }}
              onClick={() => setOpen(true)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault()
                  setOpen(true)
                  setActive((i) => Math.min(rows - 1, i + 1))
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault()
                  setActive((i) => Math.max(0, i - 1))
                } else if (e.key === 'Enter' && open && active >= 0 && active < rows) {
                  e.preventDefault()
                  if (shown[active]) pick(shown[active]!)
                  else create()
                }
              }}
              className={cn(
                'h-14 w-full rounded border bg-surface pr-12 pl-3.5 text-base text-text outline-none transition-colors duration-150',
                error ? 'border-danger' : focused ? 'border-accent' : 'border-border lg:hover:border-text-faint',
              )}
            />
            <label
              htmlFor={id}
              className={cn(
                'pointer-events-none absolute left-2.5 z-10 bg-surface px-1 transition-all duration-150',
                floated ? '-top-2 text-[11px] leading-4' : 'top-1/2 -translate-y-1/2 text-base',
                error ? 'text-danger' : focused ? 'text-accent' : 'text-text-muted',
              )}
            >
              {label}
              {required ? ' *' : ''}
            </label>
            {value ? (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onChange('')
                  setOpen(true)
                  inputRef.current?.focus()
                }}
                aria-label={`Clear ${label.toLowerCase()}`}
                className="absolute top-1/2 right-1 flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-text-muted transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none active:bg-black/10 lg:hover:bg-black/5 lg:hover:text-text"
              >
                <X size={20} />
              </button>
            ) : null}
          </div>
        </Popover.Anchor>
        <Popover.Portal>
          <Popover.Content
            side="bottom"
            align="start"
            sideOffset={4}
            collisionPadding={8}
            onOpenAutoFocus={(e) => e.preventDefault()}
            onCloseAutoFocus={(e) => e.preventDefault()}
            // Clicking the field itself keeps the list open.
            onInteractOutside={(e) => {
              if (e.target === inputRef.current) e.preventDefault()
            }}
            className="z-[70] w-[var(--radix-popper-anchor-width)]"
          >
            <ul
              ref={listRef}
              id={listId}
              role="listbox"
              aria-label={label}
              // The dialog behind blocks scrolling outside itself, and this list is outside it (in a portal):
              // keep wheel and touch scrolls from reaching that block.
              onWheel={(e) => e.stopPropagation()}
              onTouchMove={(e) => e.stopPropagation()}
              className="max-h-[min(23rem,var(--radix-popper-available-height))] overflow-y-auto rounded bg-surface py-1 shadow-lg ring-1 ring-black/5"
            >
              {loading && options.length === 0 ? (
                <li className="px-4 py-2 text-[15px] text-text-muted">Loading…</li>
              ) : (
                shown.map((o, i) => (
                  <li
                    key={o}
                    id={`${id}-opt-${i}`}
                    data-index={i}
                    role="option"
                    aria-selected={o === value}
                    onMouseDown={(e) => {
                      e.preventDefault()
                      pick(o)
                    }}
                    onMouseMove={() => active !== i && setActive(i)}
                    className={cn('flex min-h-11 cursor-pointer items-center px-4 py-1.5 text-[15px] text-text lg:min-h-10', i === active && 'bg-black/5', o === value && 'font-medium')}
                  >
                    {o}
                  </li>
                ))
              )}
              {canCreate ? (
                <li
                  id={`${id}-opt-${shown.length}`}
                  data-index={shown.length}
                  role="option"
                  aria-selected={false}
                  onMouseDown={(e) => {
                    e.preventDefault()
                    create()
                  }}
                  onMouseMove={() => active !== shown.length && setActive(shown.length)}
                  className={cn(
                    'flex min-h-11 cursor-pointer items-center gap-2 px-4 py-1.5 text-[15px] font-medium text-accent lg:min-h-10',
                    shown.length > 0 && 'border-t border-border-subtle',
                    active === shown.length && 'bg-black/5',
                  )}
                >
                  <Plus size={16} className="shrink-0" aria-hidden />
                  <span className="min-w-0 break-words">Add “{typed}”</span>
                </li>
              ) : creating ? (
                <li role="status" className="flex min-h-11 items-center gap-2 px-4 text-[15px] text-text-muted lg:min-h-10">
                  <Loader2 size={16} className="shrink-0 animate-spin" aria-hidden /> Adding “{creating}”…
                </li>
              ) : null}
            </ul>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-xs text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1 px-3.5 text-xs text-text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  )
}
