import { CakeSlice } from 'lucide-react'
import { cn } from '@/lib/cn'
import { APP_NAME } from '@/lib/nav'

/** Cake mark plus wordmark; `compact` hides the wordmark below the md breakpoint. */
export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-1 text-accent">
      <CakeSlice size={22} strokeWidth={1.75} />
      <span className={cn('text-lg font-bold tracking-tight', compact && 'hidden md:inline')}>{APP_NAME}</span>
    </span>
  )
}
