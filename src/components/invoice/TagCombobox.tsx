import { useEffect, useId, useRef, useState } from 'react'
import { ListFilter, X } from 'lucide-react'
import { cn } from '@/lib/cn'

interface TagComboboxProps {
  tags: string[]
  /** The chosen tag, or '' for all photos. */
  value: string
  onChange: (tag: string) => void
  loading?: boolean
}

/**
 * "Filter by Tag": typing narrows the list of the library's tags; choosing one filters the photos.
 * Reopening shows every tag again with the chosen one highlighted.
 */
export function TagCombobox({ tags, value, onChange, loading }: TagComboboxProps) {
  const id = useId()
  const listId = `${id}-list`
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const [text, setText] = useState(value)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  // Typing since the last pick? Until then the whole list shows.
  const [typed, setTyped] = useState(false)

  const q = text.trim().toLowerCase()
  const options = !typed || !q ? tags : [...tags.filter((t) => t.startsWith(q)), ...tags.filter((t) => !t.startsWith(q) && t.includes(q))]

  // Keep the field in step when the tag is changed from outside (e.g. cleared after an upload).
  const [shown, setShown] = useState(value)
  if (shown !== value) {
    setShown(value)
    setText(value)
    setTyped(false)
  }

  // Bring the highlighted option into view: centred when the list opens, then just enough while arrowing.
  const justOpened = useRef(false)
  useEffect(() => {
    if (!open || active < 0) return
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: justOpened.current ? 'center' : 'nearest' })
    justOpened.current = false
  }, [open, active])

  function openList() {
    justOpened.current = true
    setOpen(true)
    setActive(Math.max(0, tags.indexOf(value)))
  }

  function choose(tag: string) {
    onChange(tag)
    setText(tag)
    setTyped(false)
    setOpen(false)
  }

  function close() {
    setOpen(false)
    // Leaving without picking: an emptied field clears the filter, anything else goes back to the chosen tag.
    if (!text.trim()) {
      if (value) onChange('')
    } else setText(value)
    setTyped(false)
  }

  return (
    <div className="relative">
      <ListFilter size={20} className="pointer-events-none absolute top-[1.75rem] left-3 -translate-y-1/2 text-text-muted" aria-hidden />
      <label htmlFor={id} className="sr-only">
        Filter by Tag
      </label>
      <input
        ref={inputRef}
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && active >= 0 && options[active] ? `${id}-opt-${active}` : undefined}
        value={text}
        placeholder="Filter by Tag"
        autoComplete="off"
        onFocus={(e) => {
          e.target.select()
          openList()
        }}
        onClick={(e) => {
          if (open) return
          // Reopening selects the chosen tag, so typing replaces it.
          e.currentTarget.select()
          openList()
        }}
        onBlur={close}
        onChange={(e) => {
          setText(e.target.value)
          setTyped(true)
          setOpen(true)
          setActive(0)
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            if (!open) return openList()
            setActive((i) => Math.min(options.length - 1, i + 1))
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setActive((i) => Math.max(0, i - 1))
          } else if (e.key === 'Enter' && open) {
            e.preventDefault()
            if (options[active]) choose(options[active]!)
          } else if (e.key === 'Escape' && open) {
            // The dialog leaves Escape alone while the list is open (see PhotoLibraryDialog).
            close()
          }
        }}
        className="block h-14 w-full rounded border border-border bg-surface pr-11 pl-11 text-base text-text outline-none transition-colors duration-150 placeholder:text-text-muted focus:border-accent md:text-[15px] lg:hover:border-text-faint"
      />
      {text ? (
        <button
          type="button"
          // Keep focus in the field so the list stays usable.
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            setText('')
            setTyped(true)
            onChange('')
            inputRef.current?.focus()
          }}
          aria-label="Clear filter"
          className="absolute top-[1.75rem] right-1 flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-text-muted transition-colors duration-150 active:bg-black/10 lg:hover:bg-black/5"
        >
          <X size={18} />
        </button>
      ) : null}

      {open ? (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label="Tags"
          className="absolute inset-x-0 top-full z-10 max-h-[min(22rem,50dvh)] overflow-y-auto rounded-b bg-surface py-2 shadow-lg ring-1 ring-black/5"
        >
          {loading && tags.length === 0 ? (
            <li className="px-4 py-2 text-[15px] text-text-muted">Loading tags…</li>
          ) : options.length === 0 ? (
            <li className="px-4 py-2 text-[15px] text-text-muted">{tags.length ? 'No tags match' : 'No tags yet'}</li>
          ) : (
            options.map((tag, i) => (
              <li
                key={tag}
                id={`${id}-opt-${i}`}
                data-index={i}
                role="option"
                aria-selected={tag === value}
                // mousedown, so the pick lands before the field's blur closes the list
                onMouseDown={(e) => {
                  e.preventDefault()
                  choose(tag)
                }}
                onMouseMove={() => active !== i && setActive(i)}
                className={cn(
                  'flex min-h-11 cursor-pointer items-center px-4 text-[15px] text-text lg:min-h-9',
                  tag === value ? 'bg-accent-tint' : i === active && 'bg-black/5',
                )}
              >
                {tag}
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  )
}
