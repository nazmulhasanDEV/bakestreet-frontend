import type { ReactNode } from 'react'
import * as Tooltip from '@radix-ui/react-tooltip'

// Building blocks for detail pages (order details, customer profile).
// Pages using these need a <Tooltip.Provider> above them.

export function Tip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content sideOffset={4} className="z-[70] rounded bg-text px-2 py-1 text-xs text-white">
          {label}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}

export const iconButton =
  'relative flex size-11 items-center justify-center rounded-full text-text-muted transition-colors duration-150 active:bg-black/10 aria-disabled:cursor-default lg:size-8 lg:hover:bg-black/5 lg:hover:text-text'

export function ActionButton({ label, icon, onClick }: { label: string; icon: ReactNode; onClick: () => void }) {
  return (
    <Tip label={label}>
      <button type="button" aria-label={label} onClick={onClick} className={iconButton}>
        {icon}
      </button>
    </Tip>
  )
}

/** For actions whose screens haven't been designed yet. */
export function ComingSoonButton({ label, icon }: { label: string; icon: ReactNode }) {
  return (
    <Tip label={`${label}: coming soon`}>
      <button type="button" aria-label={`${label} (coming soon)`} aria-disabled="true" className={iconButton}>
        {icon}
      </button>
    </Tip>
  )
}

export function Section({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <div className="flex min-h-11 items-end justify-between pb-1">
        <h2 className="pb-1.5 text-xs tracking-widest text-text-muted uppercase">{title}</h2>
        {actions ? <div className="flex items-center">{actions}</div> : null}
      </div>
      <div className="rounded bg-surface">{children}</div>
    </section>
  )
}

