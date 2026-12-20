import { CreditCard } from 'lucide-react'
import { cn } from '@/lib/cn'
import { CARD_NAMES } from '@/lib/reportFormat'
import type { PaymentCard, PaymentCardBrand } from '@/types/orders'

const badge = 'flex h-6 w-10 shrink-0 items-center justify-center rounded-[3px] text-[9px] font-bold text-white'

function BrandMark({ brand }: { brand: PaymentCardBrand }) {
  if (brand === 'mastercard') {
    return (
      <span className={cn(badge, 'bg-border-subtle')}>
        <span className="size-3.5 rounded-full bg-mastercard-red" />
        <span className="-ml-1.5 size-3.5 rounded-full bg-mastercard-yellow opacity-90" />
      </span>
    )
  }
  if (brand === 'unknown') return <CreditCard size={20} className="mx-2.5 shrink-0 text-text-muted" />
  return <span className={cn(badge, { visa: 'bg-visa', amex: 'bg-amex', discover: 'bg-discover text-[7px]' }[brand])}>{{ visa: 'VISA', amex: 'AMEX', discover: 'DISCOVER' }[brand]}</span>
}

/** The card company's badge and the last four digits: "VISA •••• 3792" */
export const PaymentCardBadge = ({ card }: { card: PaymentCard }) => (
  <span className="inline-flex items-center gap-2 align-middle whitespace-nowrap">
    <span aria-hidden className="contents">
      <BrandMark brand={card.brand} />
    </span>
    <span className="sr-only">{CARD_NAMES[card.brand]} ending in</span>
    <span className="tabular text-text/70">
      <span aria-hidden>•••• </span>
      {card.last4}
    </span>
  </span>
)
