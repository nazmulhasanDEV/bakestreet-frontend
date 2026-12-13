import * as Tooltip from '@radix-ui/react-tooltip'
import { Cake, Check, Printer, TriangleAlert } from 'lucide-react'
import { completedItems, isCompleted, printState } from '@/components/orders/format'
import { Link } from 'react-router-dom'
import { cn } from '@/lib/cn'
import { PROGRESS_STEPS, type Order } from '@/types/orders'

function Tip({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content sideOffset={4} className="z-[70] rounded bg-text px-2 py-1 text-xs text-white">
          {label}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}

const iconButton =
  'relative flex size-11 shrink-0 items-center justify-center rounded-full transition-colors duration-150 active:bg-black/10 lg:size-9 lg:hover:bg-black/5'

interface OrderActionsProps {
  order: Order
  onProgress: () => void
  onPrint: () => void
}

/** Progress (🎂) and print (🖨) buttons. Canceled orders can't make progress; a to-go sale has neither. */
export function OrderActions({ order, onProgress, onPrint }: OrderActionsProps) {
  const complete = order.completedSteps >= PROGRESS_STEPS.length
  if (order.fulfillment === 'to-go') return null

  return (
    <div className="flex items-center gap-1">
      {order.status === 'canceled' ? null : (
        <Tip label={`Order progress: ${order.completedSteps} of ${PROGRESS_STEPS.length}`}>
          <button
            type="button"
            onClick={onProgress}
            aria-label={`Order progress, ${order.completedSteps} of ${PROGRESS_STEPS.length} steps done`}
            className={iconButton}
          >
            <span
              className={cn(
                'flex size-8 items-center justify-center rounded-full',
                complete ? 'border-2 border-success text-success' : 'bg-bg text-text-muted',
              )}
            >
              <Cake size={16} strokeWidth={1.75} />
            </span>
          </button>
        </Tip>
      )}
      <PrintButton order={order} onPrint={onPrint} />
    </div>
  )
}

function PrintButton({ order, onPrint }: { order: Order; onPrint: () => void }) {
  const state = printState(order)
  const printLabel =
    state === 'never' ? 'Print order (not printed yet)' : state === 'current' ? 'Print order (printed)' : 'Print order (changed since last print)'
  return (
    <Tip label={printLabel}>
      <button type="button" onClick={onPrint} aria-label={printLabel} className={cn(iconButton, 'text-text-muted')}>
        <Printer size={20} strokeWidth={1.75} />
        {state === 'current' ? (
          <Check size={11} strokeWidth={3} className="absolute right-1.5 bottom-1.5 text-text-muted lg:right-0.5 lg:bottom-0.5" aria-hidden />
        ) : state === 'stale' ? (
          <TriangleAlert size={12} className="absolute right-1.5 bottom-1.5 fill-warning text-surface lg:right-0.5 lg:bottom-0.5" aria-hidden />
        ) : null}
      </button>
    </Tip>
  )
}

/** The Calendar's actions: a plain circle whose green ring shows how many items are finished, and print. A completed order only keeps print; a to-go sale has neither. */
export function ItemProgressActions({ order, onProgress, onPrint }: OrderActionsProps) {
  if (order.fulfillment === 'to-go') return null
  const done = completedItems(order)
  const total = order.items.length
  const label = `Order progress: ${done} of ${total} items completed`
  return (
    <div className="flex items-center gap-2">
      {isCompleted(order) ? null : (
        <Tip label={label}>
          <button type="button" onClick={onProgress} aria-label={label} className={cn(iconButton, 'lg:size-11')}>
            <svg viewBox="0 0 36 36" className="size-9 -rotate-90" aria-hidden>
              <circle cx="18" cy="18" r="17" className="fill-border-subtle stroke-border" strokeWidth="2" />
              {done > 0 ? <circle cx="18" cy="18" r="17" fill="none" className="stroke-success" strokeWidth="2" pathLength={total} strokeDasharray={`${done} ${total}`} /> : null}
            </svg>
          </button>
        </Tip>
      )}
      <PrintButton order={order} onPrint={onPrint} />
    </div>
  )
}

export function ViewOrderButton({ order, className }: { order: Order; className?: string }) {
  return (
    <Link
      to={`/orders/${order.id}`}
      aria-label={`View order for ${order.customer.name}`}
      className={cn(
        'flex h-11 items-center justify-center rounded bg-accent px-4 text-sm font-medium tracking-wide text-white uppercase shadow-sm transition-colors duration-150 active:bg-accent-hover lg:h-9 lg:hover:bg-accent-hover',
        className,
      )}
    >
      View order
    </Link>
  )
}
