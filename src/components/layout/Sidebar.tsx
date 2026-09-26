import { Fragment } from 'react'
import { ChevronLeft, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { CreateDropdown } from '@/components/layout/CreateMenu'
import { Logo } from '@/components/layout/Logo'
import { NavRow } from '@/components/layout/NavRow'
import { APP_VERSION, navGroups } from '@/lib/nav'

export function Sidebar() {
  return (
    <aside className="no-print hidden h-dvh w-60 shrink-0 flex-col overflow-y-auto border-r border-border-subtle bg-surface lg:flex">
      <div className="flex items-center gap-2 px-3 pt-5 pb-4">
        <button
          type="button"
          aria-label="Collapse sidebar"
          className="flex size-8 items-center justify-center rounded-md text-text-muted transition-colors duration-150 hover:bg-black/5 active:bg-black/10 disabled:pointer-events-none disabled:opacity-50"
        >
          <ChevronLeft size={20} />
        </button>
        <Link to="/" aria-label="Dashboard" className="rounded-md">
          <Logo />
        </Link>
      </div>

      <div className="px-4">
        <CreateDropdown>
          <button
            type="button"
            className="flex h-9 w-full items-center justify-center gap-2 rounded bg-accent text-sm font-medium tracking-wide text-white uppercase shadow-md transition-colors duration-150 hover:bg-accent-hover active:shadow-sm disabled:pointer-events-none disabled:opacity-50"
          >
            <Plus size={16} />
            Create
          </button>
        </CreateDropdown>
      </div>

      <nav aria-label="Main" className="px-2 pt-3 pb-2">
        {navGroups.map((group, i) => (
          <Fragment key={i}>
            {i > 0 ? <hr className="mx-2 my-2 border-border-subtle" /> : null}
            <div className="space-y-0.5">
              {group.map((item) => (
                <NavRow key={item.label} item={item} />
              ))}
            </div>
          </Fragment>
        ))}
      </nav>

      <div className="border-t border-border-subtle py-8 text-center text-xs leading-6 text-text-muted">
        <div className="tabular">{APP_VERSION}</div>
        <div>App Version</div>
      </div>
    </aside>
  )
}
