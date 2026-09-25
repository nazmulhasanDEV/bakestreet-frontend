import { Check } from 'lucide-react'
import { ResponsiveDialog } from '@/components/ui/ResponsiveDialog'
import { useUpdateProgress } from '@/components/orders/useOrders'
import { cn } from '@/lib/cn'
import { ApiError } from '@/services/http'
import { PROGRESS_STEPS, type Order } from '@/types/orders'

interface OrderProgressDialogProps {
  order: Order
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function OrderProgressDialog({ order, open, onOpenChange }: OrderProgressDialogProps) {
  const update = useUpdateProgress(order.id)
  const done = order.completedSteps

  /**
   * Steps complete in order: clicking a step completes it and everything before it.
   * Clicking the last completed step undoes it.
   */
  function onStep(index: number) {
    const next = index + 1 === done ? index : index + 1
    if (next !== done) update.mutate(next)
  }

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} title="Order Progress">
      <div className="px-6 pt-8 pb-14 text-center">
        <p className="mx-auto max-w-md text-[15px] leading-6 text-text-muted">
          A great way to keep track of your order progress. Simply click a step &amp; confirm to mark it complete!
        </p>
        <ol className="mx-auto mt-8 flex max-w-lg items-start" aria-label={`Order progress, ${done} of ${PROGRESS_STEPS.length} steps done`}>
          {PROGRESS_STEPS.map((step, i) => {
            const complete = i < done
            const current = i === done
            // Only the last completed step can be undone; earlier ones are locked in.
            const locked = complete && i < done - 1
            return (
              <li key={step} className="relative flex flex-1 flex-col items-center">
                {i > 0 ? (
                  <span
                    className={cn('absolute top-5 right-1/2 h-px w-[calc(100%-2.75rem)] -translate-x-5.5', complete ? 'bg-success' : 'bg-border')}
                    aria-hidden
                  />
                ) : null}
                <button
                  type="button"
                  onClick={() => onStep(i)}
                  disabled={update.isPending || locked}
                  aria-label={`${step}: ${locked ? 'complete' : complete ? 'complete. Click to undo' : 'not done. Click to mark complete'}`}
                  aria-pressed={complete}
                  className="group flex size-11 items-center justify-center rounded-full transition-colors duration-150 enabled:active:bg-black/5 disabled:cursor-default lg:enabled:hover:bg-black/5"
                >
                  <span
                    className={cn(
                      'flex size-6 items-center justify-center rounded-full text-xs font-medium text-white transition-colors duration-200',
                      complete ? 'bg-success' : current ? 'bg-accent' : 'bg-text-faint',
                    )}
                  >
                    {complete ? <Check size={15} strokeWidth={3} /> : i + 1}
                  </span>
                </button>
                <span className={cn('mt-1 text-xs tracking-wide uppercase', current ? 'text-text' : 'text-text-muted')}>{step}</span>
              </li>
            )
          })}
        </ol>
        {update.isError ? (
          <p role="alert" className="mt-6 text-sm text-danger">
            {update.error instanceof ApiError ? update.error.message : "Couldn't save progress. Please try again."}
          </p>
        ) : null}
      </div>
    </ResponsiveDialog>
  )
}
