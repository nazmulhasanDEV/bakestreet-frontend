import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '@/lib/cn'

// How many layers are open; the app underneath stays inert until the last one closes.
let openLayers = 0

/**
 * A full-screen view over the app (item picker, checkout). Keyboard and screen-reader users stay inside it:
 * the app shell is made inert while it's open, and focus returns to where it was when it closes.
 */
export function FullScreenLayer({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const shell = document.getElementById('app-shell')
    const returnTo = document.activeElement instanceof HTMLElement ? document.activeElement : null
    openLayers += 1
    if (shell) shell.inert = true
    // Start inside the layer unless something in it already took focus (e.g. an autofocus field).
    if (!ref.current?.contains(document.activeElement)) ref.current?.focus({ preventScroll: true })
    return () => {
      openLayers -= 1
      if (shell && openLayers === 0) shell.inert = false
      if (returnTo?.isConnected && !returnTo.closest('[inert]')) returnTo.focus({ preventScroll: true })
    }
  }, [])

  return createPortal(
    <div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-label={label}
      tabIndex={-1}
      className={cn('fixed inset-0 z-40 flex flex-col bg-bg pt-[env(safe-area-inset-top)] outline-none', className)}
    >
      {children}
    </div>,
    document.body,
  )
}
