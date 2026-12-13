import type { ReactNode } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { cn } from '@/lib/cn'

interface ResponsiveDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  /** A line under the title. */
  subtitle?: string
  children: ReactNode
  /** Pinned under the scrolling body (e.g. the primary action). */
  footer?: ReactNode
  className?: string
}

/** A centered modal on md+, a bottom sheet on phones. */
export function ResponsiveDialog({ open, onOpenChange, title, subtitle, children, footer, className }: ResponsiveDialogProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/40" />
        <Dialog.Content
          aria-describedby={undefined}
          className={cn(
            'support-panel-in fixed z-[60] flex flex-col overflow-clip bg-surface shadow-2xl outline-none',
            'inset-x-0 bottom-0 max-h-[92dvh] rounded-t-2xl pb-[env(safe-area-inset-bottom)]',
            'md:inset-x-auto md:top-1/2 md:bottom-auto md:left-1/2 md:max-h-[calc(100dvh-4rem)] md:w-[calc(100vw-2rem)] md:max-w-[600px] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded md:pb-0',
            className,
          )}
        >
          <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-border md:hidden" aria-hidden />
          <header className="flex shrink-0 items-center justify-between border-b border-border-subtle py-2 pr-2 pl-6 md:bg-bg md:py-3">
            <div>
              <Dialog.Title className="text-base font-semibold text-text">{title}</Dialog.Title>
              {subtitle ? <p className="text-sm text-text-muted">{subtitle}</p> : null}
            </div>
            <Dialog.Close
              aria-label="Close"
              className="flex size-11 items-center justify-center rounded-full text-text-muted transition-colors duration-150 active:bg-black/10 lg:size-9 lg:hover:bg-black/5 lg:hover:text-text"
            >
              <X size={20} />
            </Dialog.Close>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
          {footer ? <div className="shrink-0 border-t border-border-subtle p-3">{footer}</div> : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
