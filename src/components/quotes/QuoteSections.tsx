import { useState, type ReactNode } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useQuoteSaved } from '@/components/quotes/useQuotes'
import { Ban, BadgeDollarSign, CalendarDays, Check, ChevronDown, MapPin, ShoppingBag, UserRound, X } from 'lucide-react'
import { OrderItemLine } from '@/components/orders/OrderItemLine'
import { QuotePhotos } from '@/components/quotes/QuoteCard'
import { Button } from '@/components/ui/Button'
import { ResponsiveDialog } from '@/components/ui/ResponsiveDialog'
import { cn } from '@/lib/cn'
import { initials } from '@/lib/initials'
import { formatMoney } from '@/lib/money'
import { ApiError } from '@/services/http'
import { quoteService } from '@/services/quoteService'
import { CANCEL_NOTE_MAX_LENGTH, CANCEL_REASONS, PRODUCTION_NOTES_MAX_LENGTH, UNABLE_TO_FULFILL, type CancelReason, type QuoteRequest, type SentQuote } from '@/types/quotes'
import { atBakery } from '@/lib/time'

const eventDay = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: '2-digit', year: 'numeric' })
const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short' })
const longDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
const stamp = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
/** Notes longer than this start folded. */
const NOTE_FOLD = 140

function Fact({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <p className="flex items-center gap-2.5 text-[13px] tracking-wider text-text uppercase">
      <span className="shrink-0 text-text" aria-hidden>
        {icon}
      </span>
      {children}
    </p>
  )
}

function Notes({ text }: { text: string }) {
  const [open, setOpen] = useState(false)
  const long = text.length > NOTE_FOLD
  return (
    <div>
      <h3 className="text-xs tracking-widest text-text-muted uppercase">Notes</h3>
      <p className="mt-2 text-[15px] leading-6 text-text-muted">
        {long && !open ? `${text.slice(0, NOTE_FOLD).trimEnd()}... ` : `${text} `}
        {long ? (
          <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="rounded text-accent underline underline-offset-2 lg:hover:text-accent-hover">
            {open ? 'Show Less' : 'Show More'}
          </button>
        ) : null}
      </p>
    </div>
  )
}

/** What the customer asked for: photo, event, servings, place, budget and notes. */
export function RequestCard({ quote }: { quote: QuoteRequest }) {
  return (
    <div className="grid overflow-hidden rounded bg-surface sm:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
      <QuotePhotos quote={quote} large />
      <div className="space-y-3 p-4 sm:p-5">
        <h2 className="text-lg font-semibold text-text">Custom Order</h2>
        <div className="space-y-2.5">
          <Fact icon={<CalendarDays size={18} />}>{eventDay.format(atBakery(quote.eventDate))}</Fact>
          <Fact icon={<ShoppingBag size={18} />}>{quote.servings} servings</Fact>
          <Fact icon={<MapPin size={18} />}>{quote.location}</Fact>
          <Fact icon={<BadgeDollarSign size={18} />}>{formatMoney(quote.budget).replace(/\.00$/, '')} budget</Fact>
        </div>
        <div className="pt-2">
          <Notes text={quote.details} />
        </div>
      </div>
    </div>
  )
}

/** What the bakery quoted: the items, then the day and how it can be received. */
export function QuotedItems({ sent, eventDate }: { sent: SentQuote; eventDate: string }) {
  const day = atBakery(eventDate)
  return (
    <div className="rounded bg-surface">
      <ul aria-label="Quoted items">
        {sent.items.map((item) => (
          <OrderItemLine key={item.id} item={item} />
        ))}
      </ul>
      <div className="mx-4 grid grid-cols-2 gap-4 border-t border-border-subtle py-5">
        <p className="text-center">
          <span className="block text-xs tracking-widest text-text-muted uppercase">{weekday.format(day)}</span>
          <span className="mt-0.5 block text-lg font-semibold text-text">{longDate.format(day)}</span>
        </p>
        <ul className="space-y-1.5 text-base text-text" aria-label="Fulfillment">
          {(
            [
              ['Store Pickup', sent.pickup],
              ['Delivery', sent.delivery],
            ] as const
          ).map(([label, on]) => (
            <li key={label} className="flex items-center gap-2.5">
              {on ? <Check size={18} aria-hidden /> : <X size={18} aria-hidden />}
              <span>
                {label}
                <span className="sr-only">{on ? ' (offered)' : ' (not offered)'}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

/** A section that folds open (Other Actions, Production Notes, History). */
export function Accordion({ title, children, defaultOpen = false }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section className="rounded bg-surface" aria-label={title}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-14 w-full items-center justify-between rounded px-4 text-left text-base text-text transition-colors duration-150 active:bg-black/5 lg:hover:bg-bg"
      >
        {title}
        <ChevronDown size={20} className={cn('text-text-muted transition-transform duration-200', open && 'rotate-180')} aria-hidden />
      </button>
      {open ? <div className="px-4 pt-2 pb-5">{children}</div> : null}
    </section>
  )
}

/** Other Actions → Cancel quote (asks first). */
export function CancelQuote({ quote }: { quote: QuoteRequest }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mx-auto flex h-11 w-full items-center justify-center gap-2 rounded border border-danger/50 bg-surface text-sm font-medium tracking-wide text-danger uppercase transition-colors duration-150 active:bg-danger-tint lg:h-10 lg:hover:bg-danger-tint"
      >
        <Ban size={18} aria-hidden />
        Cancel quote
      </button>
      <p className="mt-1.5 text-xs text-text-muted">Canceling a quote removes it from your dashboard. Active quotes are expired &amp; can no longer be booked by customer.</p>
      <CancelQuoteDialog quote={quote} open={open} onOpenChange={setOpen} />
    </>
  )
}

/** "Cancel Quote": why it's canceled (+ an optional note to the customer when unable to fulfill), then Save. Rejects a pending request or withdraws a sent quote. */
export function CancelQuoteDialog({ quote, open, onOpenChange }: { quote: QuoteRequest; open: boolean; onOpenChange: (open: boolean) => void }) {
  const [reason, setReason] = useState<CancelReason | null>(null)
  const [note, setNote] = useState('')
  const [touched, setTouched] = useState(false)
  const saved = useQuoteSaved(quote.id)
  const cancel = useMutation({
    mutationFn: (why: CancelReason) => quoteService.cancel(quote.id, why === UNABLE_TO_FULFILL && note.trim() ? { reason: why, note: note.trim() } : { reason: why }),
    onSuccess: (r) => {
      saved(r)
      onOpenChange(false)
    },
  })
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(o) => {
        if (cancel.isPending) return
        onOpenChange(o)
        if (!o) {
          setReason(null)
          setNote('')
          setTouched(false)
          cancel.reset()
        }
      }}
      title="Cancel Quote"
      className="md:max-w-[480px]"
      footer={
        <div className="p-3">
          <Button
            className="h-11 w-full uppercase"
            disabled={cancel.isPending}
            onClick={() => {
              setTouched(true)
              if (reason) cancel.mutate(reason)
            }}
          >
            {cancel.isPending ? 'Saving…' : 'Save'}
          </Button>
        </div>
      }
    >
      <div className="px-6 pt-5 pb-4">
        <p className="text-sm leading-6 text-text-muted">Canceling a quote removes it from your dashboard. Active quotes will be expired &amp; can no longer be booked by customer.</p>
        <fieldset className="mt-3">
          <legend className="sr-only">Reason</legend>
          {CANCEL_REASONS.map((r) => (
            <label key={r} className="flex min-h-11 cursor-pointer items-center gap-3 text-base text-text">
              <input type="radio" name={`cancel-${quote.id}`} value={r} checked={reason === r} onChange={() => setReason(r)} className="peer sr-only" />
              <span
                className="flex size-5 shrink-0 items-center justify-center rounded-full border-2 border-text-muted transition-colors duration-150 peer-checked:border-accent peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent"
                aria-hidden
              >
                {reason === r ? <span className="size-2.5 rounded-full bg-accent" /> : null}
              </span>
              {r}
            </label>
          ))}
        </fieldset>
        {reason === UNABLE_TO_FULFILL ? (
          <div className="mt-3">
            <div className="relative">
              <textarea
                id={`cancel-note-${quote.id}`}
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={CANCEL_NOTE_MAX_LENGTH}
                placeholder="e.g. We're fully booked / We don't make such designs, etc"
                aria-describedby={`cancel-note-help-${quote.id}`}
                className="peer block w-full resize-y rounded border border-border bg-surface px-3.5 py-3 text-base text-text outline-none transition-colors duration-150 placeholder:text-text-faint focus:border-2 focus:border-accent focus:px-[13px] focus:py-[11px] lg:hover:border-text-faint"
              />
              <label htmlFor={`cancel-note-${quote.id}`} className="pointer-events-none absolute -top-2 left-2.5 bg-surface px-1 text-[11px] leading-4 text-text-muted peer-focus:text-accent">
                Reason
              </label>
            </div>
            <p id={`cancel-note-help-${quote.id}`} className="mt-1 px-3.5 text-xs text-text-muted">
              Add a short note if you want the customer to be notified
            </p>
          </div>
        ) : null}
        {touched && !reason ? (
          <p role="alert" className="mt-1 text-sm text-danger">
            Choose a reason.
          </p>
        ) : null}
        {cancel.error ? (
          <p role="alert" className="mt-2 text-sm text-danger">
            {cancel.error instanceof ApiError ? cancel.error.message : "Couldn't cancel the quote. Try again."}
          </p>
        ) : null}
      </div>
    </ResponsiveDialog>
  )
}

/** Production Notes: private notes for staff, edited in place. */
export function ProductionNotes({ quote }: { quote: QuoteRequest }) {
  const [draft, setDraft] = useState<string | null>(null)
  const saved = useQuoteSaved(quote.id)
  const update = useMutation({ mutationFn: (notes: string) => quoteService.update(quote.id, { productionNotes: notes || null }), onSuccess: (r) => (saved(r), setDraft(null)) })
  const editing = draft !== null
  return (
    <div className="space-y-3">
      {editing ? (
        <>
          <label htmlFor="production-notes" className="sr-only">
            Production notes
          </label>
          <textarea
            id="production-notes"
            autoFocus
            rows={4}
            maxLength={PRODUCTION_NOTES_MAX_LENGTH}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Add private notes for your staff."
            className="peer block w-full resize-y rounded border border-border bg-surface px-3.5 py-3 text-base text-text outline-none transition-colors duration-150 placeholder:text-text-faint focus:border-accent"
          />
          {update.error ? (
            <p role="alert" className="text-sm text-danger">
              {update.error instanceof ApiError ? update.error.message : "Couldn't save the notes. Try again."}
            </p>
          ) : null}
          <div className="grid grid-cols-2 gap-3">
            <Button variant="secondary" className="h-11 uppercase lg:h-10" onClick={() => setDraft(null)} disabled={update.isPending}>
              Cancel
            </Button>
            <Button className="h-11 uppercase lg:h-10" onClick={() => update.mutate(draft.trim())} disabled={update.isPending || draft.trim() === (quote.productionNotes ?? '')}>
              {update.isPending ? 'Saving…' : 'Save'}
            </Button>
          </div>
        </>
      ) : (
        <>
          <div className="rounded bg-bg px-4 py-4">
            {quote.productionNotes ? (
              <p className="text-[15px] whitespace-pre-wrap text-text">{quote.productionNotes}</p>
            ) : (
              <p className="text-[15px] text-text-muted italic">
                Add private notes for your staff. This is for internal use only and will not be visible to the customer. Once order is placed, this will carry over to the order.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setDraft(quote.productionNotes ?? '')}
            className="flex h-11 w-full items-center justify-center rounded border border-border bg-surface text-sm font-medium tracking-wide text-text-muted uppercase transition-colors duration-150 active:bg-black/5 lg:h-10 lg:hover:bg-bg lg:hover:text-text"
          >
            Edit
          </button>
        </>
      )}
    </div>
  )
}

function Entry({ avatar, at, children }: { avatar: ReactNode; at: string; children: ReactNode }) {
  return (
    <li className="relative grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-3 pb-8 last:pb-0">
      <span className="absolute top-9 bottom-0 left-[1.0625rem] w-px bg-border" aria-hidden />
      <span className="relative">{avatar}</span>
      <div className="min-w-0 rounded bg-bg p-3 sm:p-4">
        <p className="text-xs tracking-widest text-text uppercase">
          <time dateTime={at}>{stamp.format(atBakery(at))}</time>
        </p>
        <div className="mt-3">{children}</div>
      </div>
    </li>
  )
}

/** History: what happened to the quote, newest first (sent quote, then the customer's request). */
export function QuoteHistory({ quote }: { quote: QuoteRequest }) {
  const sent = quote.quote
  return (
    <ol className="pt-2" aria-label="Quote history">
      {quote.status === 'canceled' && quote.canceledAt ? (
        <Entry avatar={<Avatar name={quote.canceledBy ?? 'Staff'} />} at={quote.canceledAt}>
          <p className="text-[15px] text-danger">Quote canceled{quote.cancelReason ? ` · ${quote.cancelReason}` : ''}</p>
          {quote.cancelNote ? <p className="mt-1 text-sm whitespace-pre-line text-text-muted">{quote.cancelNote}</p> : null}
        </Entry>
      ) : null}
      {sent ? (
        <Entry avatar={<Avatar name={sent.sentBy} />} at={sent.sentAt}>
          <QuotedItems sent={sent} eventDate={quote.eventDate} />
        </Entry>
      ) : null}
      <Entry
        avatar={
          <span className="flex size-9 items-center justify-center rounded-full bg-text-faint text-surface" aria-label={`${quote.customer.name} (customer)`}>
            <UserRound size={22} className="fill-surface" aria-hidden />
          </span>
        }
        at={quote.requestedAt}
      >
        <RequestCard quote={quote} />
      </Entry>
    </ol>
  )
}

function Avatar({ name }: { name: string }) {
  return (
    <span className="flex size-9 items-center justify-center rounded-full bg-text text-sm text-white" aria-label={name} title={name}>
      {initials(name)}
    </span>
  )
}
