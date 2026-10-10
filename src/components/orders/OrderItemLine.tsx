import { useState, type ReactNode } from 'react'
import { formatMoney } from '@/lib/money'
import type { OrderItem } from '@/types/orders'

/** One order item: photo, name, quantity, line price and expandable options. */
export function OrderItemLine({ item, action }: { item: OrderItem; action?: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <li className="px-4 py-3">
      <div className="flex items-start gap-3">
        {item.imageUrl ? (
          <img src={item.imageUrl} alt="" className="size-10 shrink-0 rounded-sm object-cover sm:size-8" />
        ) : (
          <span className="size-10 shrink-0 rounded-sm border border-border sm:size-8" aria-hidden />
        )}
        <div className="min-w-0 flex-1">
          <p className="text-[15px] text-text">{item.name}</p>
          {item.options.length > 0 ? (
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
              className="-my-2 min-h-11 text-sm text-accent underline underline-offset-2 lg:min-h-0 lg:py-2 lg:hover:text-accent-hover"
            >
              {open ? 'hide details' : 'show details'}
            </button>
          ) : null}
        </div>
        <span className="rounded-full bg-border-subtle px-3 py-0.5 text-xs text-text tabular" aria-label={`Quantity ${item.quantity}`}>
          {item.quantity}
        </span>
        <span className="w-16 text-right text-sm text-text tabular">{formatMoney(item.quantity * item.unitPrice)}</span>
        {action}
      </div>
      {open ? (
        <dl className="mt-3 ml-[3.25rem] space-y-3 border-l border-border py-1 pl-4 sm:ml-11">
          {item.options.map((o) => (
            <div key={o.label}>
              <dt className="text-xs tracking-widest text-text-muted uppercase">
                {o.label.replace(/-/g, ' ')}
                {o.priceDelta ? ` (+${formatMoney(o.priceDelta)})` : ''}
              </dt>
              <dd className="mt-0.5 text-[15px] break-words whitespace-pre-line text-text">{o.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </li>
  )
}
