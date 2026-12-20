import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

/** A grey 12px spaced-caps label over a white card; 32px between sections (the first follows the title directly). */
export function Section({ label, children, first, headingClassName }: { label: string; children: ReactNode; first?: boolean; headingClassName?: string }) {
  return (
    <section aria-label={label} className={first ? undefined : 'my-8'}>
      <h2 className={cn('text-xs leading-6 tracking-[1px] text-muted uppercase', headingClassName)}>{label}</h2>
      {children}
    </section>
  )
}
