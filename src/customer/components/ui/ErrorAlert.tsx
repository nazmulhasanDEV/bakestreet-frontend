import type { ReactNode } from 'react'
import { CircleAlert } from 'lucide-react'
import { cn } from '@/lib/cn'

/** The site's red message box (what's missing, or why something failed). */
export function ErrorAlert({ children, className }: { children: ReactNode; className?: string }) {
  return (
    // Material's Alert: 6px 16px padding, a 22px icon (7px above and below) and the message in an 8px-padded box.
    <div role="alert" className={cn('flex rounded bg-[#fdeded] px-4 py-1.5 text-left text-sm leading-[1.43] tracking-[0.15px] text-[#582324]', className)}>
      <span className="mr-3 flex shrink-0 py-[7px] text-danger">
        <CircleAlert size={22} aria-hidden />
      </span>
      <div className="min-w-0 overflow-auto py-2">{children}</div>
    </div>
  )
}
