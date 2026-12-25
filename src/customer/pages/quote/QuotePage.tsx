import type { ReactNode } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { CalendarDays, DollarSign, Frown, Loader2, MapPin, Truck, Users, type LucideIcon } from 'lucide-react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { Chat } from '@/customer/components/order/Chat'
import { OrderedItems } from '@/customer/components/order/OrderedItems'
import { LoadingBar } from '@/customer/components/ui/LoadingBar'
import { Notice } from '@/customer/components/ui/Notice'
import { ACTION, PageProblem } from '@/customer/components/ui/PageProblem'
import { Slider } from '@/customer/components/ui/Slider'
import { formatPrice, longDate } from '@/customer/lib/shop'
import { usePageTitle } from '@/customer/lib/usePageTitle'
import { storefrontService } from '@/customer/services/storefrontService'
import type { CustomerQuote } from '@/customer/types/storefront'
import { useNow } from '@/lib/time'

const H1 = 'mb-[11px] text-[28px] leading-[1.167] font-bold tracking-[-0.5px] text-ink sm:text-[32px]'

/** "in 5 days", "in 3 hours", "in 20 minutes" */
function fromNow(iso: string, now: number): string {
  const minutes = Math.max(1, Math.round((new Date(iso).getTime() - now) / 60_000))
  const say = new Intl.RelativeTimeFormat('en-US')
  if (minutes < 60) return say.format(minutes, 'minute')
  if (minutes < 24 * 60) return say.format(Math.round(minutes / 60), 'hour')
  return say.format(Math.round(minutes / (24 * 60)), 'day')
}

/** /quote/{id} (and /requests/{id}): a quote request — waiting for a price, priced, expired, or turned down. */
export function QuotePage() {
  const { id = '' } = useParams()
  const query = useQuery({ queryKey: ['storefront', 'quotes', id], queryFn: () => storefrontService.quote(id) })
  usePageTitle('Quote')
  if (query.isPending) return <LoadingBar label="Loading your quote" />
  if (query.isError) return <PageProblem error={query.error} what="your quote" onRetry={() => query.refetch()} />
  const quote = query.data
  if (quote.orderId) return <Navigate to={`/order/${encodeURIComponent(quote.orderId)}`} replace />
  return (
    <>
      {quote.status === 'pending' ? <Pending quote={quote} /> : quote.status === 'unavailable' ? <Unavailable quote={quote} /> : <Priced quote={quote} onStale={() => void query.refetch()} />}
      <Chat about="quotes" id={quote.id} />
    </>
  )
}

function Pending({ quote }: { quote: CustomerQuote }) {
  return (
    <div className="mx-auto max-w-[900px] px-4 pt-12 pb-40 sm:px-6">
      <h1 className={H1}>Quote Request</h1>
      <p className="text-base text-muted">Thank you for requesting a quote! We'll review the details &amp; send you a quote shortly. You'll receive a text message when your quote is ready. We look forward to serving you!</p>
      <Request quote={quote} />
    </div>
  )
}

function Unavailable({ quote }: { quote: CustomerQuote }) {
  return (
    <div className="mx-auto max-w-[600px] px-4 pt-20 pb-40 sm:px-6">
      <div className="text-center">
        <Frown className="mx-auto mb-2 size-20 text-danger" strokeWidth={1.5} aria-hidden />
        <h1 className="mb-2 text-[28px] font-bold text-ink">We're Sorry!</h1>
        <p className="text-base text-muted">We are unable to provide a quote at this time</p>
      </div>
      <Notice tone="error" title="Reason" className="my-8">
        {quote.reason ? (
          <span className="whitespace-pre-line">{quote.reason}</span>
        ) : (
          "This is because we may have sent you another quote and this is a duplicate. Or, you may have informed us that you're no longer interested in a quote. If you believe this is an error, please message us below."
        )}
      </Notice>
      <Request quote={quote} />
    </div>
  )
}

/** What was asked for: the photos, the day, the place, the budget, the servings and the notes. */
function Request({ quote }: { quote: CustomerQuote }) {
  const photos = quote.photos.map((url) => <img key={url} src={url} alt="" className="aspect-square w-full object-cover" />)
  return (
    <section aria-label="Your request" className="my-8 rounded bg-band px-4 py-6">
      <div className="grid grid-cols-[5fr_7fr] gap-4 sm:grid-cols-2">
        <div className="self-start overflow-hidden rounded-lg">
          {photos.length > 1 ? <Slider label="Photos" loop={false} slides={photos} /> : photos}
        </div>
        <ul className="space-y-1.5 text-base text-muted">
          <Fact icon={CalendarDays}>{longDate(quote.eventDate)}</Fact>
          <Fact icon={MapPin}>{quote.location}</Fact>
          <Fact icon={DollarSign}>{formatPrice(quote.budget).replace('.00', '')} Budget</Fact>
          <Fact icon={Users}>{quote.servings} servings</Fact>
        </ul>
      </div>
      {quote.details ? (
        <p className="mt-4 text-sm break-words text-muted">
          <b>Notes</b>: {quote.details}
        </p>
      ) : null}
    </section>
  )
}

const Fact = ({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) => (
  <li className="flex items-start gap-2">
    <Icon size={18} className="mt-[3px] shrink-0" aria-hidden />
    <span className="min-w-0 break-words">{children}</span>
  </li>
)

function Priced({ quote, onStale }: { quote: CustomerQuote; onStale: () => void }) {
  const navigate = useNavigate()
  const now = useNow()
  const expired = quote.status === 'expired' || (quote.expiresAt !== null && new Date(quote.expiresAt).getTime() <= now)
  const accept = useMutation({
    mutationFn: () => storefrontService.acceptQuote(quote.id),
    onSuccess: ({ cartId }) => navigate(`/cart/${encodeURIComponent(cartId)}`),
    onError: onStale,
  })
  return (
    <div className="mx-auto max-w-[600px] px-4 pt-8 pb-40 sm:px-6">
      <h1 className={H1}>
        👋 {quote.firstName}, <small className="text-[80%]">here's your custom quote!</small>
      </h1>
      <p className="text-base text-muted">Please review the details below &amp; let us know if you have any questions. When you're ready to order, simply scroll down &amp; tap the Proceed to Checkout button.</p>
      <div className="my-4">
        <OrderedItems items={quote.items} full />
      </div>
      <div className={quote.delivery ? 'grid gap-4 sm:grid-cols-2' : ''}>
        <div className="rounded bg-surface px-4 py-1.5">
          <p className="mb-0.5 text-xs leading-[1.2] tracking-[0.04em] text-muted">Event Date</p>
          <p className="text-[17px] leading-[1.35] font-bold tracking-[-0.01em] text-ink sm:text-lg">{longDate(quote.eventDate)}</p>
        </div>
        {/* The site offers delivery in its checkout; this one takes pickups only, so delivery is arranged by message. */}
        {quote.delivery ? (
          <Notice tone="success" icon={Truck}>
            Delivery is available! Message us to arrange it.
          </Notice>
        ) : null}
      </div>
      {accept.error ? (
        <Notice tone="error" className="my-4">
          {accept.error.message}
        </Notice>
      ) : null}
      {expired ? (
        <Notice tone="error" className="my-4">
          Your quote has expired. If you're interested in booking, please message us using the chat widget to check availability.
        </Notice>
      ) : (
        <>
          <Notice tone="info" className="my-4">
            Quote expires <b className="underline">{quote.expiresAt ? fromNow(quote.expiresAt, now) : 'soon'}</b>. Price is subject to change after quote expires.
          </Notice>
          {quote.pickup ? (
            <button type="button" onClick={() => accept.mutate()} disabled={accept.isPending} className={`${ACTION} w-full gap-2`}>
              {accept.isPending ? <Loader2 size={18} className="animate-spin" aria-hidden /> : null}
              Proceed to Checkout
            </button>
          ) : null}
        </>
      )}
    </div>
  )
}
