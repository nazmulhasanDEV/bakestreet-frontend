import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '@/lib/cn'

interface ChipProps {
  children: ReactNode
  /** Red (other occasions) or grey (themes). */
  tone?: 'primary' | 'secondary'
  size?: 'medium' | 'small'
  to?: string
  onClick?: () => void
}

/** The site's outlined, rounded chips. */
export function Chip({ children, tone = 'secondary', size = 'medium', to, onClick }: ChipProps) {
  const cls = cn(
    'inline-flex items-center rounded-full border align-middle text-[13px] leading-[19.5px] tracking-[0.15px] transition-colors duration-150',
    size === 'small' ? 'h-6 px-[7px]' : 'h-8 px-[11px]',
    tone === 'primary' ? 'm-1 border-brand/70 text-brand hover:bg-brand/4' : 'm-0.5 border-[#818181]/70 text-[#818181] hover:bg-[#818181]/4',
  )
  if (to)
    return (
      <Link to={to} className={cls}>
        {children}
      </Link>
    )
  return (
    <button type="button" onClick={onClick} className={cls}>
      {children}
    </button>
  )
}
