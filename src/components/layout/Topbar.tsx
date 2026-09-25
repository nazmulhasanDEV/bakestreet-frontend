import { forwardRef, type RefObject } from 'react'
import { CircleQuestionMark, Crown, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Logo } from '@/components/layout/Logo'
import { NotificationsBell } from '@/components/notifications/NotificationsBell'

const iconButton =
  'relative flex size-11 shrink-0 items-center justify-center rounded-full text-text-muted transition-colors duration-150 active:bg-black/10 disabled:pointer-events-none disabled:opacity-50 lg:size-10 lg:hover:bg-black/5'

interface TopbarProps {
  supportOpen: boolean
  supportUnread: number
  onToggleSupport: () => void
  helpButtonRef: RefObject<HTMLButtonElement | null>
}

export const Topbar = forwardRef<HTMLInputElement, TopbarProps>(function Topbar(
  { supportOpen, supportUnread, onToggleSupport, helpButtonRef },
  searchRef,
) {
  return (
    <header className="no-print flex shrink-0 items-center border-b border-border-subtle bg-surface px-3 pt-[env(safe-area-inset-top)] md:gap-2 md:px-4">
      <div className="flex h-14 flex-1 items-center md:h-[70px] md:gap-2">
      <Link to="/" aria-label="Dashboard" className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-md lg:hidden">
        <Logo compact />
      </Link>

      <div className="hidden flex-1 md:block" />

      <button
        ref={helpButtonRef}
        type="button"
        onClick={onToggleSupport}
        aria-label={supportUnread > 0 ? `Help, ${supportUnread} unread` : 'Help'}
        aria-expanded={supportOpen}
        className={iconButton}
      >
        <CircleQuestionMark size={20} strokeWidth={1.75} />
        {supportUnread > 0 ? (
          <span className="absolute top-0.5 right-0 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-danger px-1 text-[11px] font-medium text-white tabular" aria-hidden>
            {supportUnread}
          </span>
        ) : null}
      </button>

      <div className="relative min-w-0 flex-1 md:w-56 md:flex-none">
        <label htmlFor="global-search" className="sr-only">
          Search customers by name or phone
        </label>
        <input
          ref={searchRef}
          id="global-search"
          type="search"
          placeholder="Name / Phone (last 4)"
          className="h-11 w-full rounded border border-border bg-surface pr-9 pl-3 text-base md:pr-10 md:text-[15px] text-text transition-colors duration-150 outline-none placeholder:text-text-faint focus:border-accent disabled:opacity-50 lg:h-10 lg:hover:border-text-faint"
        />
        <Search
          size={18}
          className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-text-muted"
        />
      </div>

      <NotificationsBell buttonClassName={iconButton} />

      <button type="button" aria-label="Account" className={iconButton}>
        <Crown size={24} strokeWidth={1.75} className="fill-gold text-gold" />
      </button>
      </div>
    </header>
  )
})
