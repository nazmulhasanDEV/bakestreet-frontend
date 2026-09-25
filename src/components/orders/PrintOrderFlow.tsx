import { useEffect, useState } from 'react'
import { OrderPrintSheet } from '@/components/orders/OrderPrintSheet'
import { PrintConfirmDialog } from '@/components/orders/PrintConfirmDialog'
import { PrintOrderDialog } from '@/components/orders/PrintOrderDialog'
import { useMarkPrinted } from '@/components/orders/useOrders'
import { useCurrentUser } from '@/components/support/useSupport'
import type { Order, PrintLayout } from '@/types/orders'

type Phase = { name: 'choose' } | { name: 'printing'; layout: PrintLayout } | { name: 'confirm'; layout: PrintLayout }

/**
 * Print Order → browser print dialog → "Was the print successful?".
 * Mount it to start; it calls onDone when finished or dismissed.
 */
export function PrintOrderFlow({ order, onDone }: { order: Order; onDone: () => void }) {
  const [phase, setPhase] = useState<Phase>({ name: 'choose' })
  const markPrinted = useMarkPrinted()
  // The sheet shows the staff member's initials; have them loaded before printing.
  useCurrentUser()

  useEffect(() => {
    if (phase.name !== 'printing') return
    // Let the sheet render (and its images load) before the print dialog opens.
    const id = window.setTimeout(() => {
      window.print()
      setPhase({ name: 'confirm', layout: phase.layout })
    }, 250)
    return () => window.clearTimeout(id)
  }, [phase])

  return (
    <>
      <PrintOrderDialog
        order={order}
        open={phase.name === 'choose'}
        onOpenChange={(open) => !open && onDone()}
        onPrint={(layout) => setPhase({ name: 'printing', layout })}
      />
      {phase.name !== 'choose' ? (
        <>
          <OrderPrintSheet order={order} layout={phase.layout} />
          <PrintConfirmDialog
            open={phase.name === 'confirm'}
            onOpenChange={(open) => !open && onDone()}
            onReprint={() => setPhase({ name: 'printing', layout: phase.layout })}
            onConfirm={() => markPrinted.mutate({ orderId: order.id, layout: phase.layout }, { onSuccess: onDone })}
            saving={markPrinted.isPending}
            error={markPrinted.error}
          />
        </>
      ) : null}
    </>
  )
}
