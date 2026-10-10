import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

/** On/off switch with its label (a checkbox underneath, so it's keyboard and screen-reader friendly). */
export function Switch({ checked, onChange, children, className }: { checked: boolean; onChange: (checked: boolean) => void; children: ReactNode; className?: string }) {
  return (
    <label className={cn('flex min-h-11 w-fit cursor-pointer items-center gap-3 text-[15px] text-text', className)}>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span
        className="relative h-3.5 w-9 shrink-0 rounded-full bg-text-faint transition-colors duration-150 peer-checked:bg-accent-muted peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-accent after:absolute after:top-1/2 after:left-0 after:size-5 after:-translate-y-1/2 after:rounded-full after:bg-surface after:shadow-[0_1px_3px_rgb(0_0_0/0.35)] after:transition-transform after:duration-150 peer-checked:after:translate-x-4 peer-checked:after:bg-accent"
        aria-hidden
      />
      {children}
    </label>
  )
}
