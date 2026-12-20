import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

/** A white card under the progress bar, with the step's heading and line of explanation centred on top (`roomy`: more space under them, as on the form steps; `headerClass`: e.g. the form's width, which the site's heading box shares). */
export function QuotePaper({ title, subtitle, children, className, headerClass, roomy = false }: { title?: string; subtitle?: string; children: ReactNode; className?: string; headerClass?: string; roomy?: boolean }) {
  return (
    <section className={cn('rounded-[4px] bg-surface px-4 py-14 text-center shadow-[0_2px_1px_-1px_rgb(0_0_0/0.2),0_1px_1px_0_rgb(0_0_0/0.14),0_1px_3px_0_rgb(0_0_0/0.12)]', className)}>
      {title ? (
        <div className={cn(roomy ? 'mb-10' : 'mb-8', headerClass)}>
          <h2 className="mb-[9px] text-[25.6px] leading-[1.2] font-semibold tracking-[-0.21px] text-ink">{title}</h2>
          {subtitle ? <p className="text-base tracking-[0.15px] text-muted">{subtitle}</p> : null}
        </div>
      ) : null}
      {children}
    </section>
  )
}
