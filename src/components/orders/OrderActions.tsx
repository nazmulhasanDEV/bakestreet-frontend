import * as Tooltip from '@radix-ui/react-tooltip'
import { Cake, Check, Printer, TriangleAlert } from 'lucide-react'
import { printState } from '@/components/orders/format'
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

/** Progress (🎂) and print (🖨) buttons. Canceled orders can't make progress. */
export function OrderActions({ order, onProgress, onPrint }: OrderActionsProps) {
  const complete = order.completedSteps >= PROGRESS_STEPS.length
  const state = printState(order)
  const printLabel =
    state === 'never' ? 'Print order (not printed yet)' : state === 'current' ? 'Print order (printed)' : 'Print order (changed since last print)'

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
