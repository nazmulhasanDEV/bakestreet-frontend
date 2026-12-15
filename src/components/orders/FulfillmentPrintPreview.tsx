import { FULFILLMENT_LABELS, formatDueDay, formatDueWindow, fulfillmentPlace } from '@/components/orders/format'
import { useCurrentUser } from '@/components/support/useSupport'
import { PrintPreviewModal, PrintWordmark } from '@/components/ui/PrintPreviewModal'
import type { Order } from '@/types/orders'
import { atBakery } from '@/lib/time'

/** Until the API sends the bakery's own logo (CurrentUser.logoUrl). */
const DEFAULT_LOGO = '/images/home/logo.webp'

const shortDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })
const label = 'text-xs tracking-wider text-text-muted uppercase'

/** Planner → Fulfillment → print icon. */
export function FulfillmentPrintPreview({ orders, onClose }: { orders: Order[]; onClose: () => void }) {
  const { data: user } = useCurrentUser()
  return (
    <PrintPreviewModal title="Fulfillment Plan" onClose={onClose}>
      <FulfillmentSheet orders={orders} logoUrl={user?.logoUrl ?? DEFAULT_LOGO} businessName={user?.businessName ?? ''} />
    </PrintPreviewModal>
  )
}

/**
 * The paper itself: the whole list with room for handwritten notes, then one slip per order for the customer to sign.
 * On paper every slip starts a new page. `sm:` sizes are also the printed ones (a letter page is wider than 640px).
 */
function FulfillmentSheet({ orders, logoUrl, businessName }: { orders: Order[]; logoUrl: string; businessName: string }) {
  return (
    <>
      <div className="flex justify-center pt-6 pb-7">
        <PrintWordmark />
      </div>
      <div className="border border-border px-1 sm:px-2.5">
        {/* A real table, so the headings repeat on every printed page. */}
        <table className="w-full table-fixed text-left text-[11px] leading-4 text-text sm:text-[15px] sm:leading-[22px]">
          <thead>
            <tr className="border-b border-border-subtle text-xs sm:text-base sm:whitespace-nowrap lg:text-[17px]">
              <th className="w-[22%] px-1 py-4 font-bold sm:w-[18%] lg:w-[16.5%] sm:px-2 sm:py-6">Date &amp; Time</th>
              <th className="w-[31%] px-1 py-4 font-bold sm:w-[33%] sm:px-2 sm:py-6">Address</th>
              <th className="w-[31%] px-1 py-4 font-bold sm:w-[25%] sm:px-2 sm:py-6">Customer</th>
              <th className="px-1 py-4 font-bold sm:px-2 sm:py-6">Notes</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => {
              const place = fulfillmentPlace(order)
              return (
                <tr key={order.id} className="border-b border-border-subtle align-top last:border-0 [&>td]:px-1 [&>td]:py-4 [&>td]:break-words sm:[&>td]:px-2 sm:[&>td]:py-[22px]" style={{ breakInside: 'avoid' }}>
                  <td>
                    <p>{formatDueDay(order)}</p>
                    <p className="text-[10px] text-text-muted sm:mt-1 sm:text-[13px] sm:tracking-wider">{formatDueWindow(order)}</p>
                  </td>
                  <td>
                    <p>{place.line1}</p>
                    <p>{place.line2}</p>
                  </td>
                  <td>
                    <p>{order.customer.name}</p>
                    <p className="text-[10px] text-text-muted sm:mt-1 sm:text-[13px] sm:tracking-wider">{order.customer.phone}</p>
                  </td>
                  <td />
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {orders.map((order) => (
        <OrderSlip key={order.id} order={order} logoUrl={logoUrl} businessName={businessName} />
      ))}
    </>
  )
}

function OrderSlip({ order, logoUrl, businessName }: { order: Order; logoUrl: string; businessName: string }) {
  const place = fulfillmentPlace(order)
  return (
    <section
      aria-label={`Order for ${order.customer.name}`}
      className="mt-16 border border-border-subtle px-4 py-8 text-text sm:mt-20 sm:px-9 sm:py-10 print:mt-0"
      style={{ breakBefore: 'page' }}
    >
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)_auto] items-start gap-3 text-sm sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_6.25rem] sm:text-lg">
        <div className="min-w-0 break-words">
          <p className={label}>Name</p>
          <p className="text-base font-bold sm:text-xl">{order.customer.name}</p>
          <p className="mt-1">{order.customer.phone}</p>
        </div>
        <div>
          <p className={label}>Date &amp; Time</p>
          <p className="text-base font-bold sm:text-xl">{shortDay.format(atBakery(order.dueStart))}</p>
          <p className="mt-1">{formatDueWindow(order).toLowerCase()}</p>
        </div>
        <img src={logoUrl} alt={businessName} className="size-14 object-contain sm:size-25" />
      </div>

      <div className="mt-10">
        <p className={label}>{FULFILLMENT_LABELS[order.fulfillment]} Address</p>
        <p className="mt-1 text-base break-words sm:text-lg">{[place.line1, place.line2].filter(Boolean).join(', ')}</p>
      </div>

      <div className="mt-10">
        <p className={label}>Order Summary</p>
        <ul className="space-y-4">
          {order.items.map((item) => (
            <li key={item.id}>
              <p className="text-base font-bold sm:text-lg" style={{ breakAfter: 'avoid' }}>
                {item.quantity}x {item.name}
              </p>
              {item.options.map((option) => (
                <p key={option.label} className="text-[15px] leading-[26px] break-words whitespace-pre-line">
                  <span className={`${label} mr-2`}>{option.label}:</span>
                  {option.value}
                </p>
              ))}
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-20" style={{ breakInside: 'avoid' }}>
        <p className="text-[13px] leading-[27px] tracking-wide text-text-muted">
          By signing below, I acknowledge the receipt of my order. Furthermore, I declare that I inspected my order and found everything to be
          satisfactory.
        </p>
        <div className="mt-2 h-22 border border-text-faint" role="img" aria-label="Space for the customer's signature" />
      </div>
    </section>
  )
}
