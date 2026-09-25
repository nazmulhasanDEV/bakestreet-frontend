import { cn } from '@/lib/cn'

interface UnderlineTabsProps<T extends string> {
  tabs: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  label: string
}

/** Uppercase tabs with a maroon underline; scrolls sideways on narrow screens. */
export function UnderlineTabs<T extends string>({ tabs, value, onChange, label }: UnderlineTabsProps<T>) {
  return (
    <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0" role="tablist" aria-label={label}>
      <div className="flex min-w-max border-b border-border-subtle">
        {tabs.map((t) => {
          const active = t.value === value
          return (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(t.value)}
              className={cn(
                'relative h-12 px-4 text-sm font-medium tracking-wide uppercase transition-colors duration-150 active:bg-black/5',
                active ? 'text-accent' : 'text-text-muted lg:hover:text-text',
              )}
            >
              {t.label}
              {active ? <span className="absolute inset-x-0 bottom-0 h-0.5 bg-accent" aria-hidden /> : null}
            </button>
          )
        })}
      </div>
    </div>
  )
}
