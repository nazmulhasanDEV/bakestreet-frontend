import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Printer, Share, X } from 'lucide-react'
import { Tip } from '@/components/ui/DetailSection'
import { ModalSheet } from '@/components/ui/ModalSheet'
import { cn } from '@/lib/cn'
import { APP_NAME } from '@/lib/nav'

const sideButton =
  'flex size-11 shrink-0 items-center justify-center rounded bg-text-faint/50 text-text transition-colors duration-150 active:bg-text-faint lg:w-[53px] lg:hover:bg-text-faint/70'

interface PrintPreviewModalProps {
  /** What is printed, e.g. "Fulfillment Plan". */
  title: string
  /** false while the sheet is still loading: nothing to print yet. */
  ready?: boolean
  onClose: () => void
  /** The sheet. `sm:` sizes are also the printed ones (a letter page is wider than 640px). */
  children: ReactNode
}

/**
 * What will be printed, in a modal with PRINT, share and close (Planner → Fulfillment and Production).
 * Share uses the device's share sheet, or copies this page's address where there is none.
 */
export function PrintPreviewModal({ title, ready = true, onClose, children }: PrintPreviewModalProps) {
  const [printing, setPrinting] = useState(false)
  const [shared, setShared] = useState('')

  useEffect(() => {
    if (!printing) return
    // Let the print copy render before the print dialog opens.
    const id = window.setTimeout(() => {
      window.print()
      setPrinting(false)
    }, 250)
    return () => window.clearTimeout(id)
  }, [printing])

  async function share() {
    const url = window.location.href
    try {
      if (navigator.share) await navigator.share({ title, url })
      else {
        await navigator.clipboard.writeText(url)
        setShared('Link copied. Staff can open it after logging in.')
      }
    } catch (error) {
      // Closing the share sheet isn't a failure.
      if (!(error instanceof DOMException && error.name === 'AbortError')) setShared("Couldn't share. Copy the address from your browser instead.")
    }
  }

  return (
    <>
      <ModalSheet title={`Print: ${title}`} onClose={onClose} className="bg-border-subtle md:max-w-[905px]">
        <div className="shrink-0 px-4 py-4">
          <div className="flex items-center gap-3 sm:gap-4">
            <Tip label="Close">
              <button type="button" aria-label="Close" onClick={onClose} className={sideButton}>
                <X size={22} />
              </button>
            </Tip>
            <button
              type="button"
              onClick={() => setPrinting(true)}
              disabled={printing || !ready}
              className="flex h-12 flex-1 items-center justify-center gap-2.5 rounded bg-accent text-base font-medium tracking-wide text-white uppercase transition-colors duration-150 active:bg-accent-hover disabled:opacity-60 lg:hover:enabled:bg-accent-hover"
            >
              <Printer size={22} aria-hidden /> Print
            </button>
            <Tip label="Share">
              <button type="button" aria-label="Share" onClick={share} className={sideButton}>
                <Share size={22} />
              </button>
            </Tip>
          </div>
          <p role="status" className="text-center text-sm text-text not-empty:mt-3">
            {shared}
          </p>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
          <div className="bg-surface px-3 pb-12 shadow-lg sm:px-[26px]">{children}</div>
        </div>
      </ModalSheet>
      {printing
        ? createPortal(
            <div id="print-root" className="bg-surface font-sans text-text">
              {children}
            </div>,
            document.body,
          )
        : null}
    </>
  )
}

/** The app's logo as printed at the top of a sheet. */
export function PrintWordmark({ large = false }: { large?: boolean }) {
  return (
    <p className={cn('flex items-end leading-none font-bold text-accent lowercase', large ? 'text-xl sm:text-[28px]' : 'text-xl')}>
      <img src="/cake-icon.png" alt="" className={cn('mr-0.5', large ? 'size-7 sm:size-10' : 'size-7')} />
      {APP_NAME}
    </p>
  )
}
