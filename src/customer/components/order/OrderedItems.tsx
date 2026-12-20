import { useState } from 'react'
import { Image as ImageIcon } from 'lucide-react'
import { formatPrice } from '@/customer/lib/shop'
import type { OrderedItem } from '@/customer/types/storefront'

/** What was ordered or quoted: photo, name with "x 2", what was picked, and the price. */
export function OrderedItems({ items, full }: { items: OrderedItem[]; full?: boolean }) {
  return (
    <ul aria-label="Items" className="space-y-4 rounded bg-surface px-4 py-5">
      {items.map((item) => (
        <Item key={item.id} item={item} full={full} />
      ))}
    </ul>
  )
}

/** The first two choices show; VIEW MORE opens the rest (`full` always shows them all). */
function Item({ item, full }: { item: OrderedItem; full?: boolean }) {
  const [open, setOpen] = useState(false)
  const all = full || open
  return (
    <li className="flex gap-3 sm:gap-4">
      <div className="size-[72px] shrink-0 overflow-hidden rounded bg-band sm:size-[100px]">
        {item.imageUrl ? (
          <img src={item.imageUrl} alt="" className="size-full object-cover" />
        ) : (
          <span className="flex size-full items-center justify-center text-faint">
            <ImageIcon className="size-1/2" strokeWidth={1.25} aria-hidden />
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-base text-ink">
          <span className="break-words">{item.name}</span> <span className="ml-1 inline-block rounded-full bg-black/8 px-2 text-[13px] leading-6 whitespace-nowrap">x {item.quantity}</span>
        </p>
        {(all ? item.options : item.options.slice(0, 2)).map((o, n) => (
          <p key={n} className="py-0.5 text-sm break-words text-muted">
            {o.label}: {o.value}
          </p>
        ))}
        {!all && item.options.length > 2 ? (
          <button type="button" onClick={() => setOpen(true)} aria-label={`View more about ${item.name}`} className="-ml-2 flex min-h-11 items-center px-2 text-[13px] font-medium tracking-[0.46px] text-brand transition-colors duration-150 hover:bg-brand/4">
            VIEW MORE
          </button>
        ) : null}
      </div>
      <p className="shrink-0 text-right text-sm leading-6 text-ink">{formatPrice(item.total)}</p>
    </li>
  )
}
