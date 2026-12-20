import type { ReactNode } from 'react'
import * as Tooltip from '@radix-ui/react-tooltip'
import { PageFooter } from '@/components/layout/PageFooter'

/** A report's frame: title, explanation, then its controls and figures, then the page footer. */
export function ReportPage({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <Tooltip.Provider delayDuration={300}>
      <div className="w-full">
        <h1 className="text-[clamp(1.75rem,1.5rem+0.8vw,2.125rem)] leading-tight font-bold text-text">{title}</h1>
        <p className="mt-2 text-base text-text-muted lg:text-xl lg:leading-8">{subtitle}</p>
        {children}
        <PageFooter />
      </div>
    </Tooltip.Provider>
  )
}
