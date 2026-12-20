import { useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Menu, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { NAV } from '@/customer/components/layout/nav'

const LOGO = '/images/home/logo.webp'
const NAME = 'The Bakery House'

/** Logo, 48px, then the menu buttons 24px apart, all centred (desktop); ☰ + centred logo with a drawer from the left (phones). Not sticky, as on the site. */
export function SiteHeader() {
  const [open, setOpen] = useState(false)
  return (
    <header className="relative z-10 bg-surface">
      <div className="flex h-[85px] items-center justify-center gap-12 px-4">
        <Dialog.Root open={open} onOpenChange={setOpen}>
          <Dialog.Trigger aria-label="Open menu" className="absolute left-2 flex size-12 items-center justify-center rounded-full text-nav transition-colors duration-150 hover:bg-black/5 md:hidden">
            <Menu size={30} strokeWidth={2.25} />
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50 data-[state=open]:animate-[fade-in_200ms_ease-out]" />
            <Dialog.Content
              aria-describedby={undefined}
              className="fixed inset-y-0 left-0 z-50 flex w-60 flex-col bg-surface pt-[env(safe-area-inset-top)] shadow-xl outline-none data-[state=open]:animate-[slide-in_225ms_ease-out]"
            >
              <Dialog.Title className="sr-only">Menu</Dialog.Title>
              <div className="flex h-[66px] items-center justify-between border-b border-black/12 pr-2 pl-3">
                <Link to="/" onClick={() => setOpen(false)} aria-label={`${NAME} Home`}>
                  <img src={LOGO} alt="" className="size-11" />
                </Link>
                <Dialog.Close aria-label="Close menu" className="flex size-12 items-center justify-center rounded-full text-black/55 transition-colors duration-150 hover:bg-black/5">
                  <X size={22} />
                </Dialog.Close>
              </div>
              <nav aria-label="Main" className="py-2">
                {NAV.map((n) => (
                  <Link key={n.to} to={n.to} onClick={() => setOpen(false)} className="flex h-12 items-center px-4 text-base text-ink transition-colors duration-150 hover:bg-black/5">
                    {n.label}
                  </Link>
                ))}
              </nav>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>

        <Link to="/" aria-label={`${NAME} Home`} className="shrink-0">
          <img src={LOGO} alt="" className="size-[75px]" />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-6 md:flex">
          {NAV.map((n) => (
            <Link key={n.to} to={n.to} className="rounded-[4px] px-2 py-1.5 text-[0.85rem] leading-[1.75] font-bold tracking-[0.02857em] text-nav uppercase transition-colors duration-150 hover:bg-black/4 hover:text-brand">
              {n.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  )
}
