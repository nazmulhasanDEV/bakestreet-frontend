import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { CircleX } from 'lucide-react'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'
import type { FilterOptionItem } from '@/types/catalog'

interface FilterChipProps {
  label: string
  options: FilterOptionItem[] | undefined
  selected: string[]
  onChange: (values: string[]) => void
}

/** A pill that opens a list to pick one option ("Field | Flavor"); ⊗ clears it. Same pill as the Orders filters. */
export function FilterChip({ label, options, selected, onChange }: FilterChipProps) {
  const labels = selected.map((v) => options?.find((o) => o.value === v)?.label ?? v)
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
          <DropdownMenu.Content
            align="start"
            sideOffset={4}
            // Room at the bottom for the phone tab bar.
            collisionPadding={{ top: 8, right: 8, left: 8, bottom: 80 }}
            className="scroll-soft z-[60] max-h-[min(52rem,var(--radix-dropdown-menu-content-available-height))] min-w-60 rounded bg-surface py-2 shadow-lg"
          >
            {!options ? (
              <div className="space-y-2 px-4 py-2" aria-label="Loading options">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-4 w-24" />
              </div>
            ) : options.length === 0 ? (
              <p className="px-4 py-2 text-[15px] text-text-muted">No {label.toLowerCase()} options</p>
            ) : (
              <DropdownMenu.RadioGroup value={selected[0] ?? ''} onValueChange={(v) => onChange([v])}>
                {options.map((o) => (
                  <DropdownMenu.RadioItem
                    key={o.value}
                    value={o.value}
                    className="flex min-h-11 cursor-pointer items-center px-4 text-base text-text outline-none data-[highlighted]:bg-black/5 data-[state=checked]:bg-accent-tint data-[state=checked]:data-[highlighted]:bg-accent-tint lg:min-h-9"
                  >
                    {o.label}
                  </DropdownMenu.RadioItem>
                ))}
              </DropdownMenu.RadioGroup>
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
