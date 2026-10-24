import { useEffect, useId, useRef, useState } from 'react'
import { CircleX, X } from 'lucide-react'
import { cn } from '@/lib/cn'

interface MultiSelectProps {
  label: string
  options: string[]
  value: string[]
  onChange: (value: string[]) => void
  max?: number
  loading?: boolean
}

/**
 * Pick several values from a list ("Tags"): typing narrows the list, picks become chips (⊗ removes one,
 * ✕ on the right clears them all). Keyboard: ↑ ↓ Enter, Backspace removes the last chip, Escape closes the list.
 */
export function MultiSelect({ label, options, value, onChange, max = 10, loading }: MultiSelectProps) {
  const id = useId()
  const listId = `${id}-list`
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const [focused, setFocused] = useState(false)
  const [active, setActive] = useState(0)

  const q = text.trim().toLowerCase()
  const available = options.filter((o) => !value.includes(o))
  const shown = q ? [...available.filter((o) => o.toLowerCase().startsWith(q)), ...available.filter((o) => !o.toLowerCase().startsWith(q) && o.toLowerCase().includes(q))] : available
  const full = value.length >= max
  const floated = focused || value.length > 0 || Boolean(text)

  useEffect(() => {
    if (open) listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [open, active])

  function pick(option: string) {
    if (full) return
    onChange([...value, option])
    setText('')
    setActive(0)
  }

  return (
    <div className="relative">
      <div
        onMouseDown={(e) => {
          // Clicking the box (not a chip button) focuses the field.
          if (e.target === e.currentTarget) {
            e.preventDefault()
            inputRef.current?.focus()
          }
        }}
        className={cn(
          'flex min-h-14 cursor-text flex-wrap items-center gap-1.5 rounded border bg-surface py-2 pr-12 pl-3 transition-colors duration-150',
          focused ? 'border-accent' : 'border-border lg:hover:border-text-faint',
        )}
      >
        {value.map((v) => (
          <span key={v} className="flex items-center gap-1 rounded-full bg-border-subtle py-0.5 pr-0.5 pl-3 text-sm text-text">
            {v}
            <button
              type="button"
              onClick={() => onChange(value.filter((x) => x !== v))}
              aria-label={`Remove ${v}`}
              className="flex size-7 items-center justify-center rounded-full text-text-muted transition-colors duration-150 active:text-text lg:hover:text-text"
            >
              <CircleX size={18} />
            </button>
          </span>
        ))}
        <input
          ref={inputRef}
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && shown[active] ? `${id}-opt-${active}` : undefined}
          value={text}
          disabled={loading && options.length === 0}
          onChange={(e) => {
            setText(e.target.value)
            setOpen(true)
            setActive(0)
          }}
          onFocus={() => {
            setFocused(true)
            setOpen(true)
          }}
          onBlur={() => {
            setFocused(false)
            setOpen(false)
            setText('')
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setOpen(true)
              setActive((i) => Math.min(shown.length - 1, i + 1))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setActive((i) => Math.max(0, i - 1))
            } else if (e.key === 'Enter') {
              e.preventDefault()
              if (open && shown[active]) pick(shown[active]!)
            } else if (e.key === 'Backspace' && !text && value.length) {
              onChange(value.slice(0, -1))
            } else if (e.key === 'Escape' && open) {
              // Close just the list (the screen behind listens for Escape too).
              e.preventDefault()
              setOpen(false)
            }
          }}
          className="h-9 min-w-24 flex-1 bg-transparent text-base text-text outline-none"
        />
      </div>
      <label
        htmlFor={id}
        className={cn(
          'pointer-events-none absolute left-2.5 z-10 bg-surface px-1 transition-all duration-150',
          floated ? '-top-2 text-[11px] leading-4' : 'top-[1.75rem] -translate-y-1/2 text-base',
          focused ? 'text-accent' : 'text-text-muted',
        )}
      >
        {label}
      </label>
      {value.length > 0 ? (
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            onChange([])
            inputRef.current?.focus()
          }}
          aria-label={`Clear all ${label.toLowerCase()}`}
          className="absolute top-[1.75rem] right-1 flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-text-muted transition-colors duration-150 active:bg-black/10 lg:hover:bg-black/5 lg:hover:text-text"
        >
          <X size={20} />
        </button>
      ) : null}

      {open ? (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={label}
          aria-multiselectable="true"
          className="absolute inset-x-0 top-full z-20 mt-1 max-h-[min(22rem,45dvh)] overflow-y-auto rounded bg-surface py-1 shadow-lg ring-1 ring-black/5"
        >
          {loading && options.length === 0 ? (
            <li className="px-4 py-2 text-[15px] text-text-muted">Loading…</li>
          ) : full ? (
            <li className="px-4 py-2 text-[15px] text-text-muted">Up to {max} {label.toLowerCase()}.</li>
          ) : shown.length === 0 ? (
            <li className="px-4 py-2 text-[15px] text-text-muted">{available.length ? 'No matches' : `All ${label.toLowerCase()} added`}</li>
          ) : (
            shown.map((o, i) => (
              <li
                key={o}
                id={`${id}-opt-${i}`}
                data-index={i}
                role="option"
                aria-selected={false}
                onMouseDown={(e) => {
                  e.preventDefault()
                  pick(o)
                }}
                onMouseMove={() => active !== i && setActive(i)}
                className={cn('flex min-h-11 cursor-pointer items-center px-4 text-[15px] text-text lg:min-h-9', i === active && 'bg-black/5')}
              >
                {o}
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  )
}
