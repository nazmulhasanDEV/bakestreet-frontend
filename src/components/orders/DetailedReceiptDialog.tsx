import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { ResponsiveDialog } from '@/components/ui/ResponsiveDialog'
import { Skeleton } from '@/components/ui/Skeleton'
import { ReceiptDocument } from '@/components/orders/ReceiptDocument'
import { useStorePolicy } from '@/components/orders/useOrders'
import { useCurrentUser } from '@/components/support/useSupport'
import type { Order } from '@/types/orders'
import { atBakery } from '@/lib/time'

const titleDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

interface DetailedReceiptDialogProps {
  order: Order
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Receipt preview; PRINT sends exactly this document to the printer (A4). */
export function DetailedReceiptDialog({ order, open, onOpenChange }: DetailedReceiptDialogProps) {
  const { data: user, isPending: userPending } = useCurrentUser()
  const { data: policy, isPending: policyPending, isError: policyError } = useStorePolicy(open)
  const [printing, setPrinting] = useState(false)
  const ready = !userPending && (!policyPending || policyError)

  useEffect(() => {
    if (!printing) return
    // Let the print copy render (and its images load) before the print dialog opens.
    const id = window.setTimeout(() => {
      window.print()
      setPrinting(false)
    }, 250)
    return () => window.clearTimeout(id)
  }, [printing])

  const document_ = <ReceiptDocument order={order} businessName={user?.businessName ?? ''} policy={policy} />

  return (
    <>
      <ResponsiveDialog
        open={open}
        onOpenChange={onOpenChange}
        title={`Receipt • ${order.customer.name} • ${titleDate.format(atBakery(order.dueStart))}`}
        footer={
          <button
            type="button"
            onClick={() => setPrinting(true)}
            disabled={!ready || printing}
            className="h-11 w-full rounded bg-accent text-sm font-medium tracking-wide text-white uppercase shadow-md transition-colors duration-150 active:bg-accent-hover disabled:opacity-60 lg:hover:enabled:bg-accent-hover"
          >
            Print
          </button>
        }
      >
        <div className="px-6 py-5">
          {ready ? (
            <>
              {document_}
              {policyError ? (
                <p role="alert" className="pt-6 text-sm text-danger">
                  Couldn't load the store policy; the receipt will print without it.
                </p>
              ) : null}
            </>
          ) : (
            <div className="space-y-4" aria-busy="true" aria-label="Loading receipt">
              <Skeleton className="mx-auto size-14 rounded-full" />
              <Skeleton className="mx-auto h-5 w-40" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-40 w-full" />
            </div>
          )}
        </div>
      </ResponsiveDialog>
      {printing
        ? createPortal(
            <div id="print-root" className="a4-page mx-auto max-w-[680px] bg-surface font-sans">
              {document_}
            </div>,
            document.body,
          )
        : null}
    </>
  )
}
