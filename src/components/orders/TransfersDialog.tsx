import * as Dialog from '@radix-ui/react-dialog'
import { useOrderTransfers } from '@/components/orders/useOrders'
import { Button } from '@/components/ui/Button'
import { ResponsiveDialog } from '@/components/ui/ResponsiveDialog'
import { Skeleton } from '@/components/ui/Skeleton'
import { formatMoney } from '@/lib/money'
import { atBakery } from '@/lib/time'

const when = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
/** "Oct 10, 2026 8:45 pm" */
const formatWhen = (iso: string) => when.format(atBakery(iso)).replace(/,(?=[^,]*$)/, '').replace(/\s?([AP]M)$/, (_, m: string) => ` ${m.toLowerCase()}`)

/** Payment Details → bank icon: each card payment, the fee kept back and what's transferred to the bank. */
export function TransfersDialog({ orderId, open, onOpenChange }: { orderId: string; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { data, isPending, isError, refetch, isRefetching } = useOrderTransfers(orderId, open)
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Transfers"
      footer={
        <div className="flex justify-end">
          <Dialog.Close className="flex h-11 items-center rounded px-4 text-sm font-medium tracking-wide text-text-muted uppercase transition-colors duration-150 active:bg-black/10 lg:h-9 lg:hover:bg-black/5 lg:hover:text-text">
            Close
          </Dialog.Close>
        </div>
      }
    >
      <div className="px-6 py-5">
        {isPending ? (
          <div className="space-y-3" aria-busy="true" aria-label="Loading transfers">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-full" />
          </div>
        ) : isError && !data ? (
          <div role="alert" className="flex items-center justify-between gap-3 text-sm text-text-muted">
            Couldn't load the transfers.
            <Button variant="secondary" onClick={() => refetch()} disabled={isRefetching}>
              Try again
            </Button>
          </div>
        ) : data.transfers.length === 0 ? (
          <p className="text-[15px] text-text-muted">No transfers for this order. Only card payments are transferred to your bank; cash and other payments aren't.</p>
        ) : (
          <ul className="space-y-6">
            {data.transfers.map((t) => (
              <li key={t.paymentId}>
                <dl className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-2">
                  <dt className="text-[15px] text-text">{t.label}</dt>
                  <dd className="text-right text-sm text-text-muted tabular">{formatMoney(t.amount)}</dd>
                  <dt className="text-xs text-text-muted">Payment Fee</dt>
                  <dd className="text-right text-sm text-text-muted tabular">({formatMoney(t.fee)})</dd>
                  <dt className="mt-1 text-[15px] text-text">
                    Transfer initiated
                    <span className="mt-1 block text-xs text-text-muted">
                      <time dateTime={t.initiatedAt}>{formatWhen(t.initiatedAt)}</time>
                    </span>
                  </dt>
                  <dd className="mt-1 self-start text-right text-sm text-text tabular">{formatMoney(t.net)}</dd>
                </dl>
              </li>
            ))}
          </ul>
        )}
      </div>
    </ResponsiveDialog>
  )
}
