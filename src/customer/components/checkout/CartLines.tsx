import { Image as ImageIcon, Minus, Plus, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatPrice } from '@/customer/lib/shop'
import type { CartLine } from '@/customer/types/storefront'

interface CartLinesProps {
  lines: CartLine[]
  busy: boolean
  onQuantity: (line: CartLine, quantity: number) => void
  onRemove: (line: CartLine) => void
  /** A quote's items: their number and price are agreed, so there's nothing to change. */
  fixed?: boolean
}

/** ITEMS: photo, name, what was picked, the line's price with 🗑, and − n + on the right. */
export function CartLines({ lines, busy, onQuantity, onRemove, fixed }: CartLinesProps) {
  const round = 'flex size-7 sm:size-[34px] shrink-0 items-center justify-center rounded-full border transition-colors duration-150 disabled:border-black/12 disabled:text-black/26'
  return (
    <ul className="rounded bg-surface px-3 py-2" aria-label="Items">
      {lines.map((l) => (
        <li key={l.id} className="py-4">
          <div className="flex items-start gap-3 sm:gap-4">
            <Link to={l.path} className="size-[60px] shrink-0 overflow-hidden rounded-lg bg-band sm:size-[88px]" aria-label={l.name}>
              {l.imageUrl ? (
                <img src={l.imageUrl} alt="" className="size-full object-cover" />
              ) : (
                <span className="flex size-full items-center justify-center bg-[#ccc]">
                  <ImageIcon className="size-1/2 text-white" strokeWidth={1.25} aria-hidden />
                </span>
              )}
            </Link>
            <div className="min-w-0 flex-1">
              <h3 className="text-[15px] leading-[1.3] font-bold tracking-[0.1407px] text-ink sm:text-[19px] sm:tracking-[0.17822px]">{l.name}</h3>
              <div className="mt-1">
                {l.choices.map((c) => (
                  <p key={c.field} className="text-sm leading-[1.43] tracking-[0.14994px] break-words text-muted">
                    {c.name}: {c.values.join(' • ')}
                  </p>
                ))}
              </div>
              <div className="mt-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <p className="text-sm leading-[1.5] font-bold tracking-[0.13132px] text-ink sm:text-[15px] sm:tracking-[0.1407px]">{formatPrice(l.unitPrice * l.quantity)}</p>
                  {fixed ? null : <button type="button" onClick={() => onRemove(l)} disabled={busy} aria-label={`Remove ${l.name}`} className="flex size-[25px] items-center justify-center rounded-full p-1 sm:size-[26px] text-[#d63031] transition-colors duration-150 hover:bg-[#d63031]/8 disabled:opacity-50">
                    <Trash2 size={18} />
                  </button>}
                </div>
                {fixed ? <p className="text-[15px] text-muted">Qty {l.quantity}</p> : <div className="flex items-center gap-2">
                  <button type="button" onClick={() => onQuantity(l, l.quantity - 1)} disabled={busy || l.quantity <= 1} aria-label={`Fewer ${l.name}`} className={`${round} border-black/30 text-black/55 hover:enabled:bg-black/4`}>
                    <Minus size={18} />
                  </button>
                  <p className="min-w-5 text-center text-[15px] leading-[1.5] font-semibold text-ink sm:text-base" aria-label={`Quantity ${l.quantity}`}>
                    {l.quantity}
                  </p>
                  <button type="button" onClick={() => onQuantity(l, l.quantity + 1)} disabled={busy || l.quantity >= 99} aria-label={`More ${l.name}`} className={`${round} border-brand text-brand hover:enabled:bg-brand/8`}>
                    <Plus size={18} />
                  </button>
                </div>}
              </div>
            </div>
          </div>
        </li>
      ))}
    </ul>
  )
}
