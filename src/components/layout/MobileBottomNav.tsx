import { useState } from 'react'
import { House, Menu, Plus, ShoppingBag, ShoppingCart } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { CreateSheet } from '@/components/layout/CreateMenu'
import { MoreSheet } from '@/components/layout/MoreSheet'
import { cn } from '@/lib/cn'
import { navGroups } from '@/lib/nav'

/** Items that live in the bar itself; everything else goes in the More sheet. */
const barLabels = new Set(['Orders', 'Catalog'])
const moreGroups = navGroups
  .map((group) => group.filter((item) => !barLabels.has(item.label)))
  .filter((group) => group.length > 0)

const tabClasses =
  'flex h-full flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium text-text-muted transition-colors duration-150 active:bg-black/5 disabled:opacity-50'

export function MobileBottomNav() {
  const [moreOpen, setMoreOpen] = useState(false)

  return (
    <>
      <nav
        aria-label="Main"
        className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-border-subtle bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <div className="flex h-16 items-stretch">
          <NavLink to="/" end className={({ isActive }) => cn(tabClasses, isActive && 'text-accent')}>
            <House size={22} strokeWidth={1.75} />
            Home
          </NavLink>
          <NavLink to="/orders" className={({ isActive }) => cn(tabClasses, isActive && 'text-accent')}>
            <ShoppingBag size={22} strokeWidth={1.75} />
            Orders
          </NavLink>

          <div className="flex flex-1 items-start justify-center">
            <CreateSheet>
              <button
                type="button"
                aria-label="Create"
                className="-mt-5 flex size-14 items-center justify-center rounded-full bg-accent text-white shadow-lg ring-4 ring-surface transition-colors duration-150 active:bg-accent-hover disabled:opacity-50"
              >
                <Plus size={26} />
              </button>
            </CreateSheet>
          </div>

          <NavLink to="/catalog" className={({ isActive }) => cn(tabClasses, isActive && 'text-accent')}>
            <ShoppingCart size={22} strokeWidth={1.75} />
            Catalog
          </NavLink>
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen(true)}
            className={cn(tabClasses, moreOpen && 'text-accent')}
          >
            <Menu size={22} strokeWidth={1.75} />
            More
          </button>
        </div>
      </nav>

      <MoreSheet open={moreOpen} onOpenChange={setMoreOpen} groups={moreGroups} />
    </>
  )
}
