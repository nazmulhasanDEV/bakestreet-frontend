import { ResponsiveDialog } from '@/components/ui/ResponsiveDialog'
import { completedItems, isItemComplete } from '@/components/orders/format'
import { cn } from '@/lib/cn'
import type { Order } from '@/types/orders'

/** The Calendar's "Order Progress": which of the order's items are finished (green) and which aren't (grey). */
export function ItemProgressDialog({ order, onClose }: { order: Order; onClose: () => void }) {
  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title="Order Progress"
      subtitle={`${completedItems(order)}/${order.items.length} items completed`}
      className="md:max-w-[488px]"
    >
      <ul className="space-y-4 px-6 py-10">
        {order.items.map((item) => {
          const done = isItemComplete(order, item)
          return (
            <li key={item.id} className="flex items-start gap-3 text-[17px] leading-6 text-text">
              <span className={cn('mt-0.5 size-5 shrink-0 rounded-full', done ? 'bg-success' : 'bg-border')} role="img" aria-label={done ? 'Completed' : 'Not completed'} />
              {item.quantity}x {item.name}
            </li>
          )
        })}
      </ul>
    </ResponsiveDialog>
  )
}
