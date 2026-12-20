import { useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { CardPayment, type PaidCard } from '@/customer/components/checkout/CardPayment'
import { PhoneField } from '@/customer/components/checkout/PhoneField'
import { Section } from '@/customer/components/checkout/Section'
import { useHome } from '@/customer/components/home/useHome'
import { OutlinedText } from '@/customer/components/item/OutlinedText'
import { OrderedItems } from '@/customer/components/order/OrderedItems'
import { LoadingBar } from '@/customer/components/ui/LoadingBar'
import { ACTION, PageProblem } from '@/customer/components/ui/PageProblem'
import { cartTotal, contactProblems, phoneE164, slotLabel } from '@/customer/lib/checkout'
import { formatPrice, longDate } from '@/customer/lib/shop'
import { usePageTitle } from '@/customer/lib/usePageTitle'
import { storefrontService } from '@/customer/services/storefrontService'
import type { Cart } from '@/customer/types/storefront'
import { ApiError } from '@/services/http'

/** /booking/{cartId}: paying for a class or an event, whose place and time are already set. */
export function BookingPage() {
  usePageTitle('Checkout')
  const { id = '' } = useParams()
  const cart = useQuery({ queryKey: ['storefront', 'cart', id], queryFn: () => storefrontService.cartById(id) })
  if (cart.isPending) return <LoadingBar label="Loading your booking" />
  const gone = cart.error instanceof ApiError && cart.error.status === 404
  if (cart.isError && !gone) return <PageProblem error={cart.error} what="your booking" onRetry={() => cart.refetch()} />
  if (!cart.data?.lines.length)
    return (
      <div className="my-12 px-4 text-center">
        <h1 className="mb-6 text-2xl font-bold text-ink">Your cart is empty!</h1>
        <Link to="/shop" className={ACTION}>
          Shop Now
        </Link>
      </div>
    )
  if (!cart.data.booking) return <Navigate to={`/cart/${encodeURIComponent(id)}`} replace />
  return <BookingForm cart={cart.data} booking={cart.data.booking} />
}

function BookingForm({ cart, booking }: { cart: Cart; booking: NonNullable<Cart['booking']> }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const store = useHome().data?.locations.find((s) => s.id === booking.storeId)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('+1 ')
  const [problem, setProblem] = useState<string | null>(null)
  const total = cartTotal(cart.lines)

  const pay = useMutation({
    mutationFn: (card: PaidCard) => {
      const [firstName = '', ...rest] = name.trim().split(/\s+/)
      return storefrontService.checkout({ cartId: cart.id, fulfillment: 'pickup', storeId: booking.storeId, date: booking.date, time: booking.time, firstName, lastName: rest.join(' '), email: email.trim(), phone: phoneE164(phone)!, payment: 'full', card })
    },
    onSuccess: ({ orderId }) => {
      void queryClient.invalidateQueries({ queryKey: ['storefront', 'cart'], exact: true })
      navigate(`/order/${orderId}`)
    },
    onError: (e) => setProblem(e.message),
  })

  function submit(card: PaidCard | null) {
    const missing = contactProblems({ date: booking.date, time: booking.time, firstName: name, lastName: '-', phone, email }).map((p) => p.replace('First Name', 'Name'))
    if (missing.length) return setProblem(missing.join(' '))
    if (card) pay.mutate(card)
  }

  return (
    <div className="mx-auto max-w-[600px] px-4 pt-12 pb-40 sm:px-6">
      <h1 className="mb-6 text-2xl font-bold text-ink">Checkout</h1>
      <Section label="Items" first>
        <OrderedItems items={cart.lines.map((l) => ({ id: l.id, name: l.name, quantity: l.quantity, imageUrl: l.imageUrl, options: l.choices.map((c) => ({ label: c.name, value: c.values.join(' • ') })), total: l.unitPrice * l.quantity }))} />
      </Section>
      <div className="grid gap-x-4 sm:grid-cols-2">
        <Section label="Where">
          <div className="min-h-[86px] rounded bg-surface p-4 text-base text-ink">
            <p className="mb-1.5">{store?.street}</p>
            <p>{store?.cityLine}</p>
          </div>
        </Section>
        <Section label="When">
          <div className="min-h-[86px] rounded bg-surface p-4 text-base text-ink">
            <p className="mb-1.5">{longDate(booking.date)}</p>
            <p>{slotLabel(booking.time)}</p>
          </div>
        </Section>
      </div>
      <Section label="Contact details">
        <div className="grid gap-6 rounded bg-surface px-4 pt-6 pb-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <OutlinedText label="Name" required value={name} onChange={setName} maxLength={80} autoComplete="name" />
          </div>
          <OutlinedText label="Email" required value={email} onChange={setEmail} maxLength={120} autoComplete="email" />
          <PhoneField id="booking-phone" label="Phone" value={phone} onChange={setPhone} />
        </div>
      </Section>
      <Section label="Payment summary">
        <dl className="rounded bg-surface p-4 text-xs leading-[25px] tracking-[1px] text-muted uppercase">
          {[
            ['Subtotal', total],
            ['Total (USD)', total],
            ['Payment due today', total],
          ].map(([label, cents]) => (
            <div key={label} className="flex justify-between gap-4 last:text-ink">
              <dt>{label}</dt>
              <dd>{formatPrice(cents as number)}</dd>
            </div>
          ))}
        </dl>
      </Section>
      <Section label="Card Details">
        <CardPayment amount={total} busy={pay.isPending} onPay={submit} />
      </Section>

      <Dialog.Root open={Boolean(problem)} onOpenChange={(open) => !open && setProblem(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
          <Dialog.Content className="fixed top-1/2 left-1/2 z-50 w-[min(600px,calc(100vw-32px))] -translate-1/2 rounded bg-surface p-6 shadow-xl outline-none">
            <Dialog.Title className="mb-4 text-xl font-medium text-ink">Cart Error</Dialog.Title>
            <Dialog.Description className="text-base text-ink">Please correct the errors below to proceed with your order. Your card has not been charged yet.</Dialog.Description>
            <p role="alert" className="mt-4 mb-8 text-base text-danger">
              {problem}
            </p>
            <Dialog.Close className={`${ACTION} w-full`}>Close</Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}
