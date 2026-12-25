import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { CustomItemScreen } from '@/components/invoice/CustomItemScreen'
import { useQuoteSaved } from '@/components/quotes/useQuotes'
import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/money'
import { atBakery } from '@/lib/time'
import { ApiError } from '@/services/http'
import { quoteService } from '@/services/quoteService'
import type { QuoteRequest, SendQuoteRequest } from '@/types/quotes'

const eventDay = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
/** What the customer wrote, without the " • Occasion: Birthday" the website adds. */
const request = (details: string) => details.replace(/\s*•\s*Occasion:.*$/s, '').trim()
/** Longer notes get "Show More". */
const SHORT_NOTES = 110

/**
 * "Add Quote" on a pending request: the "+ Custom item" screen with the request in its header. Save sends the price to
 * the customer, and the quote becomes active.
 */
export function AddQuoteScreen({ quote, onClose }: { quote: QuoteRequest; onClose: () => void }) {
  const [more, setMore] = useState(false)
  const saved = useQuoteSaved(quote.id)
  const send = useMutation({
    mutationFn: (input: SendQuoteRequest) => quoteService.send(quote.id, input),
    onSuccess: (r) => {
      saved(r)
      onClose()
    },
  })
  const photo = quote.photos[0]
  const long = quote.details.length > SHORT_NOTES

  const heading = (
    <div className="flex items-center gap-3">
      {photo ? <img src={photo} alt="" className="hidden size-11 shrink-0 rounded object-cover sm:block" /> : null}
      <div className="min-w-0">
        <h1 className="text-base font-semibold text-text">Quote Request</h1>
        <p className="truncate text-xs font-medium tracking-wider text-text uppercase">
          {eventDay.format(atBakery(quote.eventDate))} • {quote.servings} servings • {formatMoney(quote.budget).replace(/\.00$/, '')} budget
        </p>
        {quote.details ? (
          <p className={cn('hidden text-sm text-text-muted sm:block', !more && 'truncate')}>
            {more || !long ? quote.details : `${quote.details.slice(0, SHORT_NOTES).trimEnd()}…`}{' '}
            {long ? (
              <button type="button" onClick={() => setMore((v) => !v)} aria-expanded={more} className="rounded text-accent underline underline-offset-2 lg:hover:text-accent-hover">
                {more ? 'Show Less' : 'Show More'}
              </button>
            ) : null}
          </p>
        ) : null}
      </div>
    </div>
  )

  return (
    <CustomItemScreen
      onClose={() => !send.isPending && onClose()}
      onSave={(line) => {
        send.mutate({
          items: [
            {
              name: line.name,
              price: line.custom!.price,
              quantity: line.quantity,
              variants: line.options.map((o) => ({ name: o.groupName, value: o.name, amount: o.price })),
              note: line.notes.specialRequest,
              inscription: line.notes.inscription,
              tags: line.custom!.tags,
            },
          ],
        })
      }}
      quote={{
        heading,
        title: 'Quote Request',
        photo: photo ? { url: photo, alt: `${quote.customer.name}'s inspiration photo` } : null,
        defaultType: 'Cake',
        maxQty: 99,
        noteStart: `We can accommodate your request "${request(quote.details)}"`,
        busy: send.isPending,
        error: send.error ? (send.error instanceof ApiError ? send.error.message : "Couldn't send the quote. Check your connection and try again.") : null,
      }}
    />
  )
}
