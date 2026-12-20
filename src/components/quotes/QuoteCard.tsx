import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { Ban, CalendarDays, Clock, Crown, ReceiptText, Send } from 'lucide-react'
import { PhotoGallery, type GalleryImage } from '@/components/invoice/PhotoGallery'
import { formatAgo } from '@/components/orders/format'
import { UserDetailsDialog } from '@/components/quotes/UserDetailsDialog'
import { useCurrentUser } from '@/components/support/useSupport'
import { Tip } from '@/components/ui/DetailSection'
import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/money'
import { QUOTE_RESPONSE_HOURS, type QuoteRequest } from '@/types/quotes'
import { initials } from '@/lib/initials'
import { atBakery } from '@/lib/time'

const eventDay = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: '2-digit', year: 'numeric' })

function Line({ icon, className, children }: { icon: ReactNode; className?: string; children: ReactNode }) {
  return (
    <p className={cn('flex items-center gap-2 text-xs tracking-wide uppercase', className ?? 'text-text-muted')}>
      <span className={cn('shrink-0', className ? undefined : 'text-text-faint')} aria-hidden>
        {icon}
      </span>
      {children}
    </p>
  )
}

/** The card's photo (with how many the customer sent); opens them all full screen, where they can be printed. */
export function QuotePhotos({ quote, large }: { quote: QuoteRequest; large?: boolean }) {
  const [open, setOpen] = useState(false)
  const [printing, setPrinting] = useState(false)
  const count = quote.photos.length
  const images: GalleryImage[] = quote.photos.map((url, i) => ({ id: `${quote.id}-${i}`, url, name: `${quote.customer.name} photo ${i + 1}`, removable: false }))

  useEffect(() => {
    if (!printing) return
    // Let the sheet (and its photos) render before the print dialog opens.
    const id = window.setTimeout(() => {
      window.print()
      setPrinting(false)
    }, 250)
    return () => window.clearTimeout(id)
  }, [printing])

  if (count === 0) return <div className={cn('shrink-0 border border-border bg-surface', large ? 'aspect-square w-full' : 'size-24 sm:size-48')} aria-hidden />
  return (
    <div className={cn('relative shrink-0', large && 'w-full')}>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`View ${count} ${count === 1 ? 'photo' : 'photos'} from ${quote.customer.name}`}
        className={cn('block transition-opacity duration-150 active:opacity-80 lg:hover:opacity-90', large && 'w-full')}
      >
        <img
          src={quote.photos[0]}
          alt=""
          loading="lazy"
          className={cn('bg-border-subtle object-cover', large ? 'aspect-square w-full' : 'size-24 border-4 border-border-subtle sm:size-48')}
        />
      </button>
      {count > 1 ? (
        <span className="pointer-events-none absolute -top-2 -right-2 flex size-5 items-center justify-center rounded-full bg-info text-[11px] font-medium text-white tabular" aria-hidden>
          {count}
        </span>
      ) : null}
      <PhotoGallery open={open} onOpenChange={setOpen} images={images} showLinks={false} onPrint={() => setPrinting(true)} />
      {printing
        ? createPortal(
            <div id="print-root" className="bg-surface p-6 font-sans text-text">
              <h1 className="text-lg font-semibold">{quote.customer.name}</h1>
              <p className="text-sm text-text-muted">
                Quote #{quote.number} · {eventDay.format(atBakery(quote.eventDate))} · {count} {count === 1 ? 'photo' : 'photos'}
              </p>
              <div className="mt-4 grid grid-cols-2 gap-4">
                {quote.photos.map((url, i) => (
                  <img key={i} src={url} alt="" className="aspect-square w-full break-inside-avoid object-cover" />
                ))}
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  )
}

/** Who sent the quote: the account owner's crown, or a staff member's initials. Opens their details. */
function SentBy({ name }: { name: string }) {
  const me = useCurrentUser().data?.name
  const owner = name === me
  const [open, setOpen] = useState(false)
  return (
    <>
      <Tip label={`Quoted by ${name}`}>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={`Quoted by ${name}: view details`}
          className="flex size-11 shrink-0 items-center justify-center rounded-full transition-colors duration-150 active:bg-black/10 lg:size-10 lg:hover:bg-black/5"
        >
          {owner ? (
            <Crown size={26} strokeWidth={1.75} className="fill-gold text-gold" aria-hidden />
          ) : (
            <span className="flex size-9 items-center justify-center rounded-full bg-text text-sm text-white" aria-hidden>
              {initials(name)}
            </span>
          )}
        </button>
      </Tip>
      <UserDetailsDialog name={name} owner={owner} open={open} onOpenChange={setOpen} />
    </>
  )
}

/** One quote request: the customer's photo (with how many they sent), who, when, and where it stands. */
export function QuoteCard({ quote, now }: { quote: QuoteRequest; now: number }) {
  const overdue = now - new Date(quote.requestedAt).getTime() > QUOTE_RESPONSE_HOURS * 3_600_000
  const sent = quote.quote
  return (
    <article className="rounded bg-surface p-4" aria-label={`${sent ? 'Quote for' : 'Quote request from'} ${quote.customer.name}`}>
      <div className="flex gap-4">
        <QuotePhotos quote={quote} />
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="space-y-2">
            <h3 className="truncate text-base font-semibold text-text">
              {sent ? (
                quote.customer.name
              ) : (
                <Link to={`/quotes/${encodeURIComponent(quote.id)}`} className="rounded lg:hover:underline">
                  {quote.customer.name}
                </Link>
              )}
            </h3>
            <Line icon={<CalendarDays size={16} />}>{eventDay.format(atBakery(quote.eventDate))}</Line>
            {sent ? (
              <>
                <Line icon={<ReceiptText size={16} />}>
                  {formatMoney(sent.total)} <span aria-hidden>•</span> {sent.itemCount} item(s)
                </Line>
                {quote.status === 'canceled' && quote.canceledAt ? (
                  <Line icon={<Ban size={16} />} className="text-danger">
                    Canceled ({formatAgo(quote.canceledAt, now)})
                  </Line>
                ) : (
                  <Line icon={<Send size={16} />}>Quoted ({formatAgo(sent.sentAt, now)})</Line>
                )}
              </>
            ) : (
              <Line icon={<Clock size={16} />} className={overdue ? 'text-danger' : undefined}>
                Pending ({formatAgo(quote.requestedAt, now)})
              </Line>
            )}
          </div>
          <div className="mt-auto flex items-center justify-end gap-3 pt-4">
            {sent ? (
              <>
                <SentBy name={sent.sentBy} />
                <Link
                  to={`/quotes/${encodeURIComponent(quote.id)}`}
                  aria-label={`View quote for ${quote.customer.name}`}
                  className="flex h-11 items-center rounded bg-border px-4 text-sm font-medium tracking-wide text-text-muted uppercase shadow-sm transition-colors duration-150 active:bg-text-faint/40 lg:h-10 lg:hover:bg-text-faint/30 lg:hover:text-text"
                >
                  View quote
                </Link>
              </>
            ) : (
              <Link
                to={`/quotes/${encodeURIComponent(quote.id)}`}
                aria-label={`Send quote to ${quote.customer.name}`}
                className="flex h-11 items-center rounded bg-accent px-4 text-sm font-medium tracking-wide text-white uppercase shadow-sm transition-colors duration-150 active:bg-accent-hover lg:h-9 lg:hover:bg-accent-hover"
              >
                Send quote
              </Link>
            )}
          </div>
        </div>
      </div>
    </article>
  )
}
