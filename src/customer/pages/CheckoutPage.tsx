import { usePageTitle } from '@/customer/lib/usePageTitle'
import { useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { CardFields } from '@/customer/components/checkout/CardFields'
import { cardBrand, cardProblems, EMPTY_CARD, type CardInput } from '@/customer/lib/card'
import { CartLines } from '@/customer/components/checkout/CartLines'
import { DateField } from '@/customer/components/checkout/DateField'
import { PhoneField } from '@/customer/components/checkout/PhoneField'
import { useHome } from '@/customer/components/home/useHome'
import { OutlinedSelect } from '@/customer/components/item/OutlinedSelect'
import { OutlinedText } from '@/customer/components/item/OutlinedText'
import { ErrorAlert } from '@/customer/components/ui/ErrorAlert'
import { cn } from '@/lib/cn'
import { cartAvailableOn, cartTotal, contactProblems, DEPOSIT_RATE, depositAllowed, earliestDay, phoneE164, timeSlots } from '@/customer/lib/checkout'
import { formatPrice } from '@/customer/lib/shop'
import { ApiError } from '@/services/http'
import { storefrontService } from '@/customer/services/storefrontService'
import type { Cart, CartLine } from '@/customer/types/storefront'
import { bakeryDay } from '@/lib/time'

/** /cart/{id}: "Checkout — Choose options below & pay to confirm your order". */
export function CheckoutPage() {
  usePageTitle()
  const { id = '' } = useParams()
  const cart = useQuery({ queryKey: ['storefront', 'cart', id], queryFn: () => storefrontService.cartById(id) })

  if (cart.isPending) return <Skeleton />
  if (cart.isError) {
    const gone = cart.error instanceof ApiError && cart.error.status === 404
    return (
      <Message title={gone ? 'This cart is no longer available.' : "We couldn't load your cart."} text={gone ? 'It may have been checked out already.' : cart.error.message}>
        {!gone ? (
          <button type="button" onClick={() => cart.refetch()} className={brandButton}>
            Try again
          </button>
        ) : null}
      </Message>
    )
  }
  if (!cart.data.lines.length) return <Message title="Your cart is empty." text="Add something from the shop to check out." />
  return <CheckoutForm cart={cart.data} />
}

const brandButton = 'flex h-10 items-center rounded bg-brand px-5 text-sm font-medium tracking-wider text-white uppercase shadow-raised transition-colors duration-150 hover:bg-brand-hover'

function Message({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-3 px-4 text-center">
      <h1 className="text-2xl font-semibold text-ink">{title}</h1>
      <p className="text-muted">{text}</p>
      <div className="mt-2 flex gap-3">
        {children}
        <Link to="/shop" className={brandButton}>
          Online Shop
        </Link>
      </div>
    </div>
  )
}

/** A grey 12px spaced-caps label over a white card; 32px between sections (the first follows the title directly). */
function Section({ label, children, first, headingClassName }: { label: string; children: ReactNode; first?: boolean; headingClassName?: string }) {
  return (
    <section aria-label={label} className={first ? undefined : 'my-8'}>
      <h2 className={cn('text-xs leading-6 tracking-[1px] text-muted uppercase', headingClassName)}>{label}</h2>
      {children}
    </section>
  )
}

function CheckoutForm({ cart }: { cart: Cart }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const stores = useHome().data?.locations ?? []
  const [now] = useState(() => new Date())
  const today = bakeryDay(now)
  const earliest = earliestDay(cart.lines, now)

  const [storeId, setStoreId] = useState<string | null>(null)
  const store = stores.find((s) => s.id === storeId) ?? stores[0]
  const [date, setDate] = useState<string | null>(null)
  const [time, setTime] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('+1 ')
  const [payment, setPayment] = useState<'full' | 'deposit'>('full')
  const [card, setCard] = useState<CardInput>(EMPTY_CARD)
  const [tried, setTried] = useState(false)

  // A picked day the cart can no longer make (an item was added / changed) is dropped.
  const day = date && date >= earliest && cartAvailableOn(cart.lines, date, now) ? date : null
  const slots = timeSlots(store, day)
  const slot = slots.some((s) => s.value === time) ? time : ''
  const canDeposit = depositAllowed(day, today)
  const pay = canDeposit ? payment : 'full'
  const total = cartTotal(cart.lines)
  const dueNow = pay === 'deposit' ? Math.round(total * DEPOSIT_RATE) : total
  const problems = contactProblems({ date: day, time: slot, firstName, lastName, phone, email })

  const setCart = (next: Cart) => {
    queryClient.setQueryData(['storefront', 'cart', cart.id], next)
    queryClient.setQueryData(['storefront', 'cart'], next)
  }
  const change = useMutation({
    mutationFn: (a: { line: CartLine; quantity: number | null }) => (a.quantity === null ? storefrontService.removeLine(cart.id, a.line.id) : storefrontService.setQuantity(cart.id, a.line.id, a.quantity)),
    onSuccess: setCart,
  })
  const checkout = useMutation({
    mutationFn: () =>
      storefrontService.checkout({
        cartId: cart.id,
        fulfillment: 'pickup',
        storeId: store!.id,
        date: day!,
        time: slot,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        phone: phoneE164(phone)!,
        payment: pay,
        card: { brand: cardBrand(card.number), last4: card.number.replace(/\D/g, '').slice(-4) },
      }),
    onSuccess: (order) => {
      queryClient.setQueryData(['storefront', 'cart'], { id: '', lines: [], count: 0 })
      void queryClient.invalidateQueries({ queryKey: ['storefront', 'cart'], exact: true })
      navigate(`/order/${order.orderId}`, { state: order })
    },
  })

  function submit() {
    setTried(true)
    if (problems.length || Object.keys(cardProblems(card)).length || !store) return
    checkout.mutate()
  }

  const banner = tried && problems.length ? problems.join(' ') : checkout.error ? (checkout.error instanceof ApiError ? checkout.error.message : "Couldn't take the payment. Please try again.") : null
  // Material's radio: a 24px circle (20px on the Pickup / Delivery cards) inside a 42px round hit area.
  const radio = (on: boolean, disabled?: boolean, small?: boolean) =>
    cn('flex shrink-0 items-center justify-center rounded-full border-2', small ? 'size-[17px]' : 'size-5', disabled ? 'border-black/26' : on ? 'border-brand' : 'border-muted')
  const dot = (small?: boolean) => <span className={cn('rounded-full bg-brand', small ? 'size-2' : 'size-2.5')} />

  return (
    <div className="mx-auto max-w-[900px] px-4 pt-8 pb-40 sm:px-6">
      <div className="mb-6">
        <h1 className="text-[2rem] leading-[1.167] font-bold tracking-[-0.01562em] text-ink">Checkout</h1>
        <p className="mb-[5.6px] text-base text-muted">Choose options below &amp; pay to confirm your order</p>
      </div>

      <Section label="Items" first>
        <CartLines lines={cart.lines} busy={change.isPending} onQuantity={(line, quantity) => change.mutate({ line, quantity })} onRemove={(line) => change.mutate({ line, quantity: null })} />
        {change.error ? (
          <p role="alert" className="mt-2 text-sm text-danger">
            {change.error.message}
          </p>
        ) : null}
      </Section>

      <Section label="Fulfillment">
        <div className="rounded bg-surface p-4">
          <div className="mb-4 grid grid-cols-2 gap-2 sm:gap-3" role="radiogroup" aria-label="Fulfillment">
            <label className="flex min-h-[52px] cursor-pointer items-center justify-between gap-2.5 rounded-lg border-2 border-brand px-2.5 py-2 sm:min-h-14 sm:gap-4 sm:px-3.5 sm:py-2.5">
              <span className="text-[13px] leading-[1.2] font-semibold tracking-[0.09282px] text-ink sm:text-[15px] sm:tracking-[0.1071px]">Pickup</span>
              <input type="radio" name="fulfillment" checked readOnly className="sr-only" />
              <span className="flex size-7 shrink-0 items-center justify-center sm:size-8" aria-hidden>
                <span className={radio(true, false, true)}>{dot(true)}</span>
              </span>
            </label>
            <label className="flex min-h-[52px] cursor-not-allowed items-center justify-between gap-2.5 rounded-lg border-2 border-black/12 bg-[#fafafa] px-2.5 py-2 sm:min-h-14 sm:gap-4 sm:px-3.5 sm:py-2.5">
              <span className="text-[13px] leading-[1.2] font-semibold tracking-[0.09282px] text-black/38 sm:text-[15px] sm:tracking-[0.1071px]">Delivery (not available)</span>
              <input type="radio" name="fulfillment" disabled className="sr-only" />
              <span className="flex size-7 shrink-0 items-center justify-center sm:size-8" aria-hidden>
                <span className={radio(false, true, true)} />
              </span>
            </label>
          </div>

          <div className="mt-6 px-2">
            <div className="mb-2">
              <h3 className="inline text-xs leading-6 tracking-[1px] text-muted uppercase">Where &amp; when?</h3>
            </div>
            <div role="radiogroup" aria-label="Pickup store">
              {stores.map((s) => {
                const on = s.id === store?.id
                return (
                  <div key={s.id} className="py-1">
                    <label className="mr-4 -ml-[11px] inline-flex cursor-pointer items-center text-base text-ink">
                      <input type="radio" name="store" value={s.id} checked={on} onChange={() => setStoreId(s.id)} className="peer sr-only" />
                      <span className="flex size-[42px] items-center justify-center rounded-full peer-focus-visible:bg-brand/10" aria-hidden>
                        <span className={radio(on)}>{on ? dot() : null}</span>
                      </span>
                      <span>
                        {s.street}, {s.cityLine}
                      </span>
                    </label>
                  </div>
                )
              })}
            </div>
            <div className="grid gap-6 pt-4 pb-[3px] sm:grid-cols-2">
              <DateField today={today} earliest={earliest} value={day} onChange={setDate} isOff={(d) => !cartAvailableOn(cart.lines, d, now)} />
              <div>
                <OutlinedSelect label="Time" required options={slots.map((s) => ({ value: s.value, label: s.label }))} value={slot ? [slot] : []} onChange={(v) => setTime(v[0] ?? '')} />
              </div>
            </div>
          </div>
        </div>
      </Section>

      <Section label="Contact details">
        <div className="grid gap-6 rounded bg-surface px-4 pt-6 pb-4 sm:grid-cols-2">
          <OutlinedText label="First Name" required value={firstName} onChange={setFirstName} maxLength={60} />
          <OutlinedText label="Last Name" required value={lastName} onChange={setLastName} maxLength={60} />
          <OutlinedText label="Email" required value={email} onChange={setEmail} maxLength={120} />
          <PhoneField id="checkout-phone" label="Phone" value={phone} onChange={setPhone} />
        </div>
      </Section>

      <Section label="Payment summary">
        <div className="rounded bg-surface p-4">
          <div className="mb-4 flex flex-wrap" role="radiogroup" aria-label="Payment">
            {(
              [
                ['full', 'Pay in Full', false],
                ['deposit', 'Pay Deposit (only for orders due in more than 7 days)', !canDeposit],
              ] as const
            ).map(([value, label, disabled]) => {
              const on = pay === value
              return (
                <label key={value} className={cn('mr-4 -ml-[11px] flex items-center text-base', disabled ? 'cursor-not-allowed text-black/38' : 'cursor-pointer text-ink')}>
                  <input type="radio" name="payment" value={value} checked={on} disabled={disabled} onChange={() => setPayment(value)} className="peer sr-only" />
                  <span className="flex size-[42px] items-center justify-center rounded-full peer-focus-visible:bg-brand/10" aria-hidden>
                    <span className={radio(on, disabled)}>{on ? dot() : null}</span>
                  </span>
                  <span>{label}</span>
                </label>
              )
            })}
          </div>
          <dl className="text-xs leading-6 tracking-[1px] text-muted uppercase">
            <div className="flex min-h-[25px] gap-6">
              <dt className="flex-1">Subtotal</dt>
              <dd className="flex-1 text-right">{formatPrice(total)}</dd>
            </div>
            <div className="flex min-h-[25px] items-center gap-2">
              <dt className="flex-1">Total (USD)</dt>
              <dd className="text-right">{formatPrice(total)}</dd>
            </div>
            {pay === 'deposit' ? (
              <div className="flex min-h-[25px] items-center gap-2 text-ink">
                <dt className="flex-1">Deposit due now</dt>
                <dd className="text-right">{formatPrice(dueNow)}</dd>
              </div>
            ) : null}
          </dl>
        </div>
      </Section>

      {banner ? <ErrorAlert className="mt-8">{banner}</ErrorAlert> : null}

      <Section label="Card Details" headingClassName="mb-[4.2px]">
        <div className="rounded bg-surface px-4 pt-6 pb-8">
          {/* On the site this block is Stripe's card form (an embedded frame, 287px tall). */}
          <div className={cn('-my-1 min-h-[409px] sm:min-h-[287px]', !(tried && Object.keys(cardProblems(card)).length) && 'sm:h-[287px]')}>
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
            onClick={submit}
            disabled={checkout.isPending}
            className="flex h-[42px] w-full items-center justify-center gap-2 rounded bg-brand px-[22px] py-2 text-[0.9375rem] leading-[1.75] font-medium tracking-[0.02857em] text-white uppercase shadow-raised transition-colors duration-150 hover:enabled:bg-brand-hover disabled:opacity-80"
          >
            {checkout.isPending ? <Loader2 size={18} className="animate-spin" aria-hidden /> : null}
            Pay {formatPrice(dueNow)}
          </button>
        </div>
      </Section>
    </div>
  )
}

/** "Phone" with the 🇺🇸 +1 prefix, formatted as typed: +1 (610) 525-4139. */
function Skeleton() {
  return (
    <div className="mx-auto max-w-[852px] space-y-6 px-4 pt-10" aria-busy="true" aria-label="Loading">
      <div className="h-10 w-48 animate-pulse rounded bg-black/8" />
      <div className="h-28 animate-pulse rounded bg-black/5" />
      <div className="h-56 animate-pulse rounded bg-black/5" />
      <div className="h-40 animate-pulse rounded bg-black/5" />
    </div>
  )
}
