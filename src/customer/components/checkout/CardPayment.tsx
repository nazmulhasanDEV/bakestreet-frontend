import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { CardFields } from '@/customer/components/checkout/CardFields'
import { cardBrand, cardProblems, EMPTY_CARD, type CardInput } from '@/customer/lib/card'
import { formatPrice } from '@/customer/lib/shop'
import type { CheckoutRequest } from '@/customer/types/storefront'
import { cn } from '@/lib/cn'

export type PaidCard = CheckoutRequest['card']

/**
 * The card form, the policies and PAY (checkout, a booking, an order's balance). `onPay` gets the card, or null when
 * it isn't filled in right (shown here), so the page can show its own missing fields at the same time.
 */
export function CardPayment({ amount, busy, onPay }: { amount: number; busy: boolean; onPay: (card: PaidCard | null) => void }) {
  const [card, setCard] = useState<CardInput>(EMPTY_CARD)
  const [tried, setTried] = useState(false)
  const wrong = Object.keys(cardProblems(card)).length > 0

  function pay() {
    setTried(true)
    onPay(wrong ? null : { brand: cardBrand(card.number), last4: card.number.replace(/\D/g, '').slice(-4) })
  }

  return (
    <div className="rounded bg-surface px-4 pt-6 pb-8">
      {/* On the site this block is Stripe's card form (an embedded frame, 287px tall). */}
      <div className={cn('-my-1 min-h-[409px] sm:min-h-[287px]', !(tried && wrong) && 'sm:h-[287px]')}>
        <CardFields value={card} onChange={setCard} showErrors={tried} />
        <p className="mt-2 text-sm leading-[1.45] text-muted sm:mt-0">By providing your card information, you allow The Bakery House to charge your card for future payments in accordance with their terms.</p>
      </div>
      <div className="mt-2 mb-4">
        <p className="mb-[5.32px] text-[0.95rem] leading-[1.43] tracking-[0.162792px] text-muted">
          By selecting the button below, I agree to the{' '}
          <Link to="/store-policy" className="text-brand underline">
            Cancelation, Refund &amp; Store Policies
          </Link>{' '}
          and I acknowledge the{' '}
          <a href="https://bakestreet.co/privacy-policy" target="_blank" rel="noreferrer" className="text-brand underline">
            Privacy Policy
          </a>{' '}
          and{' '}
          <a href="https://bakestreet.co/terms-of-service" target="_blank" rel="noreferrer" className="text-brand underline">
            Terms of Service
          </a>
          .
        </p>
      </div>
      <button
        type="button"
        onClick={pay}
        disabled={busy}
        className="flex h-11 w-full items-center justify-center gap-2 rounded bg-brand px-[22px] py-2 text-[0.9375rem] leading-[1.75] font-medium tracking-[0.02857em] text-white uppercase shadow-raised transition-colors duration-150 hover:enabled:bg-brand-hover disabled:opacity-80"
      >
        {busy ? <Loader2 size={18} className="animate-spin" aria-hidden /> : null}
        Pay {formatPrice(amount)}
      </button>
    </div>
  )
}
