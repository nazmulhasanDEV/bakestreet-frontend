import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

/** The shared "nothing found" illustration (from the design). */
export const NO_RESULTS_IMAGE = '/images/no-items.svg'

interface NoResultsProps {
  title: ReactNode
  hint?: ReactNode
  action?: ReactNode
  /** Smaller picture for tight spots (dialogs). */
  compact?: boolean
  className?: string
}

/** Shown wherever a list or search comes back empty. */
export function NoResults({ title, hint, action, compact, className }: NoResultsProps) {
  return (
    <div className={cn('flex flex-col items-center px-6 text-center', compact ? 'py-4' : 'py-8', className)}>
      <img src={NO_RESULTS_IMAGE} alt="" className={cn('w-auto max-w-full', compact ? 'h-32' : 'h-44 sm:h-52')} />
      <p className={cn('mt-2 text-text', compact ? 'text-base' : 'text-lg')}>{title}</p>
      {hint ? <p className="mt-1 max-w-md text-[15px] text-text-muted">{hint}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  )
}
