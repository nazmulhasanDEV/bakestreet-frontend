import type { ReactNode } from 'react'
import { CircleAlert, CircleCheck, Info, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'

const TONES: Record<'success' | 'info' | 'error', { icon: LucideIcon; box: string; mark: string }> = {
  success: { icon: CircleCheck, box: 'bg-success-tint text-success-ink', mark: 'text-success-icon' },
  info: { icon: Info, box: 'bg-info-tint text-info-ink', mark: 'text-info-icon' },
  error: { icon: CircleAlert, box: 'bg-danger-tint text-danger-ink', mark: 'text-danger' },
}

/** The site's coloured message box, with an optional bold title. */
export function Notice({ tone, title, icon, children, className }: { tone: 'success' | 'info' | 'error'; title?: string; icon?: LucideIcon; children: ReactNode; className?: string }) {
  const { icon: toneIcon, box, mark } = TONES[tone]
  const Icon = icon ?? toneIcon
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={cn('flex rounded px-4 py-1.5 text-sm leading-[1.43] tracking-[0.15px]', title ? 'items-start' : 'items-center', box, className)}>
      <Icon size={22} className={cn('mr-3 shrink-0', title && 'mt-[7px]', mark)} aria-hidden />
      <div className="min-w-0 py-2 break-words">
        {title ? <p className="mb-1 text-base leading-normal font-medium">{title}</p> : null}
        {children}
      </div>
    </div>
  )
}
