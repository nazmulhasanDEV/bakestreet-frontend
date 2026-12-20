import { useState, type ReactNode } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { cn } from '@/lib/cn'

interface ModalSheetProps {
  /** Read by screen readers; the visible heading is up to the content. */
  title: string
  onClose: () => void
  /** Background and, from tablets up, the width (md:max-w-…). */
  className?: string
  /** From tablets up, only as tall as the content instead of the whole height. */
  fitContent?: boolean
  children: ReactNode
}

/** A large modal over the page; on phones a sheet from the bottom. Escape or a click outside closes it. */
export function ModalSheet({ title, onClose, className, fitContent = false, children }: ModalSheetProps) {
  // What opened it, to go back to on close.
  const [returnTo] = useState(() => document.activeElement as HTMLElement | null)
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/50" />
        <Dialog.Content
          aria-describedby={undefined}
          // Focus the modal itself: focusing a button would open its tooltip.
          onOpenAutoFocus={(e) => {
            e.preventDefault()
            ;(e.currentTarget as HTMLElement).focus()
          }}
          onCloseAutoFocus={() => returnTo?.focus({ preventScroll: true })}
          className={cn(
            'support-panel-in fixed inset-x-0 bottom-0 z-[60] flex h-[94dvh] flex-col overflow-clip rounded-t-2xl pb-[env(safe-area-inset-bottom)] shadow-2xl outline-none md:inset-x-auto md:top-8 md:left-1/2 md:h-auto md:w-[calc(100vw-2rem)] md:-translate-x-1/2 md:rounded md:pb-0',
            fitContent ? 'md:bottom-auto md:max-h-[calc(100dvh-4rem)] md:min-h-96' : 'md:bottom-8',
            className,
          )}
        >
          <Dialog.Title className="sr-only">{title}</Dialog.Title>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
