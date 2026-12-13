import { useId, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { cn } from '@/lib/cn'
import { storefrontService } from '@/customer/services/storefrontService'

/**
 * "Search by Theme": a big bold box that suggests the themes containing what's typed (e.g. "uni" → communion,
 * unicorn) once something is typed. Enter searches what's typed, or the highlighted theme; so does 🔍.
 */
export function ThemeSearch({ initial = '', onSubmit }: { initial?: string; onSubmit: (text: string) => void }) {
  const id = useId()
  const tags = useQuery({ queryKey: ['storefront', 'design-tags'], queryFn: storefrontService.designTags, staleTime: Infinity })
  const [text, setText] = useState(initial)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const options = useMemo(() => {
    const q = text.trim().toLowerCase()
    return q ? (tags.data?.tags ?? []).filter((t) => t.toLowerCase().includes(q)) : []
  }, [text, tags.data])
  const showing = open && options.length > 0

  function submit(value: string) {
    setOpen(false)
    if (value.trim()) onSubmit(value.trim())
  }

  return (
    <div className="relative">
      <div className="flex items-center rounded-[4px] bg-surface py-[9px] pr-2 pl-[9px] shadow-[inset_0_0_0_1px_#ececec]">
        <input
          role="combobox"
          aria-expanded={showing}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={showing && active >= 0 ? `${id}-${active}` : undefined}
          aria-label="Search by Theme"
          placeholder="Search by Theme"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            setOpen(Boolean(e.target.value))
            setActive(-1)
          }}
          onBlur={() => setOpen(false)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' && options.length) {
              e.preventDefault()
              setOpen(true)
              setActive((a) => (a + 1) % options.length)
            } else if (e.key === 'ArrowUp' && options.length) {
              e.preventDefault()
              setOpen(true)
              setActive((a) => (a <= 0 ? options.length - 1 : a - 1))
            } else if (e.key === 'Enter') {
              e.preventDefault()
              const pick = showing && active >= 0 ? options[active]! : text
              setText(pick)
              submit(pick)
            } else if (e.key === 'Escape') setOpen(false)
          }}
          className="min-w-0 flex-1 bg-transparent py-[7.5px] pr-1 pl-[5px] text-[32px] leading-[46px] font-bold tracking-[0.3px] text-ink outline-none placeholder:text-black/40"
        />
        <button type="button" onClick={() => submit(text)} aria-label="search tags" className="flex size-10 shrink-0 items-center justify-center rounded-full text-black/55 transition-colors duration-150 hover:bg-black/5">
          <Search size={24} strokeWidth={2.25} />
        </button>
      </div>
      {showing ? (
        <ul id={`${id}-list`} role="listbox" aria-label="Themes" className="absolute inset-x-0 top-full z-20 mt-px max-h-[40vh] overflow-auto rounded-[4px] bg-surface py-2 text-left shadow-[0_5px_5px_-3px_rgb(0_0_0/0.2),0_8px_10px_1px_rgb(0_0_0/0.14),0_3px_14px_2px_rgb(0_0_0/0.12)]">
          {options.map((o, i) => (
            <li
              key={o}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === active}
              // Pick before the box loses focus.
              onMouseDown={(e) => {
                e.preventDefault()
                setText(o)
                submit(o)
              }}
              onMouseEnter={() => setActive(i)}
              className={cn('cursor-pointer px-4 py-1.5 text-base text-ink', i === active && 'bg-black/4')}
            >
              {o}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
