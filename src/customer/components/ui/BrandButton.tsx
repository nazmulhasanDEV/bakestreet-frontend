import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '@/lib/cn'

/** The site's red (or grey) raised button, as a link. */
export function BrandButton({ to, children, tone = 'brand', upper = true, className }: { to: string; children: ReactNode; tone?: 'brand' | 'quote'; upper?: boolean; className?: string }) {
  return (
    <Link
      to={to}
      className={cn(
        'inline-flex items-center justify-center rounded text-white shadow-raised transition-colors duration-200',
        upper && 'uppercase',
        tone === 'brand' ? 'bg-brand hover:bg-brand-hover' : 'bg-quote hover:bg-quote-hover',
        className,
      )}
    >
      {children}
    </Link>
  )
}
