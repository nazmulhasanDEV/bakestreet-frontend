import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { NavLink, useLocation } from 'react-router-dom'
import { cn } from '@/lib/cn'
import type { NavItem } from '@/lib/nav'

const rowClasses =
  'flex min-h-12 w-full items-center gap-4 py-1 text-left leading-5 rounded-md px-2.5 text-[15px] text-text transition-colors duration-150 active:bg-black/10 disabled:pointer-events-none disabled:opacity-50 lg:hover:bg-black/5'

/** Whether the open page is this entry or one under it. */
const holds = (item: NavItem, pathname: string): boolean =>
  Boolean(item.to && pathname.startsWith(item.to)) || Boolean(item.children?.some((child) => holds(child, pathname)))

interface NavRowProps {
  item: NavItem
  onNavigate?: () => void
  /** Sub-items are indented under their parent. */
  depth?: number
}

/** One navigation entry: a link, an expandable group, or (for now) a menu-only item. */
export function NavRow({ item, onNavigate, depth = 0 }: NavRowProps) {
  const { pathname } = useLocation()
  // A group starts open when one of its pages is the current one.
  const [expanded, setExpanded] = useState(() => holds(item, pathname))
  const icon = <item.icon size={depth > 0 ? 18 : 20} strokeWidth={1.75} className="shrink-0 text-text/75" />
  const indent = depth > 0 ? { paddingLeft: `${0.625 + depth * 1.25}rem` } : undefined

  if (item.to) {
    return (
      <NavLink
        to={item.to}
        onClick={onNavigate}
        style={indent}
        className={({ isActive }) => cn(rowClasses, isActive && 'bg-accent-tint text-accent lg:hover:bg-accent-tint')}
      >
        {icon}
        {item.label}
      </NavLink>
    )
  }

  if (item.expandable) {
    return (
      <>
        <button type="button" aria-expanded={expanded} onClick={() => setExpanded((v) => !v)} className={rowClasses} style={indent}>
          {icon}
          <span className="flex-1 text-left">{item.label}</span>
          <ChevronDown size={18} className={cn('transition-transform duration-200', expanded && 'rotate-180')} />
        </button>
        {expanded && item.children ? (
          <div className="space-y-0.5">
            {item.children.map((child) => (
              <NavRow key={child.label} item={child} onNavigate={onNavigate} depth={depth + 1} />
            ))}
          </div>
        ) : null}
      </>
    )
  }

  return (
    <button type="button" className={rowClasses} style={indent}>
      {icon}
      {item.label}
    </button>
  )
}
