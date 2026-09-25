import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

type BadgeTone = 'neutral' | 'accent' | 'warning' | 'danger' | 'success'

const toneClasses: Record<BadgeTone, string> = {
  neutral: 'bg-bg text-text-muted border-border-subtle',
  accent: 'bg-accent-tint text-accent border-transparent',
  warning: 'bg-warning-tint text-warning border-transparent',
  danger: 'bg-danger-tint text-danger border-transparent',
  success: 'bg-success-tint text-success border-transparent',
}

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone
}

export function Badge({ tone = 'neutral', className, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium',
        toneClasses[tone],
        className,
      )}
      {...props}
    />
  )
}
