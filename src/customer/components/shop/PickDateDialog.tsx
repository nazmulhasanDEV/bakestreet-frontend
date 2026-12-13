import { useState, type ReactNode } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { CircleAlert, CircleCheck, Info, X } from 'lucide-react'
import { MonthCalendar } from '@/customer/components/ui/MonthCalendar'
import { availableOn, longDate, shortDate } from '@/customer/lib/shop'
import type { ShopItem } from '@/customer/types/storefront'

interface PickDateDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Today and the first day that can be picked (YYYY-MM-DD). */
  today: string
  earliest: string
  /** The day already picked, if any. */
  value: string | null
  /** Picking from an item: its availability on the chosen day is checked here first. */
  item?: ShopItem | null
  /** CONTINUE / VIEW ITEMS AVAILABLE ON …: the day chosen, and whether to go on to the item. */
  onPick: (day: string, openItem: boolean) => void
}

/**
 * "Pick a Date", as on the site: a month calendar, then CONTINUE. Opened from an item, it first says whether that item
 * can be had on the chosen day (if not, the button shows what is available that day instead), and warns that changing
 * the date empties the cart.
 */
export function PickDateDialog({ open, onOpenChange, today, earliest, value, item, onPick }: PickDateDialogProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50 data-[state=open]:animate-[fade-in_200ms_ease-out]" />
        <Dialog.Content
          aria-describedby="pick-date-help"
          className="fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-4rem)] w-[calc(100vw-4rem)] max-w-[600px] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded bg-surface shadow-2xl outline-none data-[state=open]:animate-[fade-in_200ms_ease-out]"
        >
          {/* Mounted only while open, so it starts from the saved day each time. */}
          {open ? <Body today={today} earliest={earliest} value={value} item={item ?? null} onPick={onPick} /> : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function Body({ today, earliest, value, item, onPick }: Omit<PickDateDialogProps, 'open' | 'onOpenChange'> & { item: ShopItem | null }) {
  const [now] = useState(() => new Date())
  const [picked, setPicked] = useState<string | null>(value && value >= earliest ? value : null)
  const ok = picked && item ? availableOn(item, picked, now) : true
  return (
    <>
      <header className="flex h-[58px] shrink-0 items-center justify-between bg-page pr-3 pl-6">
        <Dialog.Title className="text-base font-medium text-ink">Pick a Date</Dialog.Title>
        <Dialog.Close aria-label="close" className="flex size-10 items-center justify-center rounded-full text-black/55 transition-colors duration-150 hover:bg-black/5">
          <X size={22} />
        </Dialog.Close>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-6 pt-6 pb-4">
        <div id="pick-date-help" className="space-y-2 border-b border-black/12 pb-6">
          {picked && item ? (
            ok ? (
              <Alert tone="success"> This item is available on {longDate(picked)}. Click the button below to continue.</Alert>
            ) : (
              <Alert tone="error"> Sorry, this item is unavailable on {longDate(picked)}. Pick a different date or click the button below to see what&apos;s available.</Alert>
            )
          ) : (
            <p className="text-base text-ink">{item ? 'This item has limited availability. Please select a date below to check availability.' : 'Some of our items have limited availability. Please select one of the available dates & click the button below to check availability.'}</p>
          )}
          {value && picked && value !== picked ? <Alert tone="info"> Please note that changing date will clear your shopping cart.</Alert> : null}
        </div>
        <div className="mt-4 flex justify-center">
          <MonthCalendar today={today} earliest={earliest} value={picked} onPick={setPicked} />
        </div>
      </div>
      <footer className="shrink-0 border-t border-black/12 p-2.5">
        <button
          type="button"
          disabled={!picked}
          onClick={() => picked && onPick(picked, ok)}
          className="flex h-9 w-full items-center justify-center rounded bg-brand text-sm font-medium tracking-[0.02857em] text-white uppercase shadow-raised transition-colors duration-150 hover:enabled:bg-brand-hover disabled:bg-black/12 disabled:text-black/38 disabled:shadow-none"
        >
          {ok ? 'Continue' : `View items available on ${picked ? shortDate(picked) : ''}`}
        </button>
      </footer>
    </>
  )
}

/** Material's standard alerts: green (success), red (error), blue (info). */
function Alert({ tone, children }: { tone: 'success' | 'error' | 'info'; children: ReactNode }) {
  const style = {
    success: { box: 'bg-[#edf7ed] text-[#1e4620]', icon: <CircleCheck size={22} className="text-[#2e7d32]" aria-hidden /> },
    error: { box: 'bg-[#fdeded] text-[#5f2120]', icon: <CircleAlert size={22} className="text-[#d32f2f]" aria-hidden /> },
    info: { box: 'bg-[#e5f6fd] text-[#014361]', icon: <Info size={22} className="text-[#0288d1]" aria-hidden /> },
  }[tone]
  return (
    <div role="alert" className={`flex gap-3 rounded px-4 py-1.5 text-sm leading-[1.43] ${style.box}`}>
      <span className="py-[7px]">{style.icon}</span>
      <p className="py-2">{children}</p>
    </div>
  )
}
