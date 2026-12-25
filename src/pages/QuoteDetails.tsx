import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import * as Tooltip from '@radix-ui/react-tooltip'
import { useQuery } from '@tanstack/react-query'
import { Ban, ChevronLeft, MessageSquareMore, Pencil, Plus, Share2, UserRound } from 'lucide-react'
import { CustomerDialog } from '@/components/customers/CustomerDialog'
import { CustomerChatDialog } from '@/components/orders/CustomerChatDialog'
import { formatAgo, formatIn } from '@/components/orders/format'
import { EditQuoteDialog, ShareLinkDialog } from '@/components/quotes/QuoteDialogs'
import { AddQuoteScreen } from '@/components/quotes/AddQuoteScreen'
import { Accordion, CancelQuote, CancelQuoteDialog, ProductionNotes, QuotedItems, QuoteHistory, RequestCard } from '@/components/quotes/QuoteSections'
import { Button } from '@/components/ui/Button'
import { iconButton, Tip } from '@/components/ui/DetailSection'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'
import { useNow } from '@/lib/time'
import { ApiError } from '@/services/http'
import { quoteService } from '@/services/quoteService'

/** Quotes → a quote: a pending request (add a quote or reject it), or a sent quote (create the order, cancel, notes, history). */
export function QuoteDetails() {
  const { id = '' } = useParams()
  const now = useNow(60_000)
  const [customerOpen, setCustomerOpen] = useState(false)
  const [chatOpen, setChatOpen] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [rejectOpen, setRejectOpen] = useState(false)
  const [adding, setAdding] = useState(false)
  const { data, isPending, error, refetch, isRefetching } = useQuery({ queryKey: ['quotes', 'detail', id], queryFn: () => quoteService.get(id) })

  let content: ReactNode
  if (isPending) {
    content = (
      <div className="space-y-4" aria-busy="true" aria-label="Loading quote">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-4 w-72" />
        <Skeleton className="h-80 w-full rounded" />
      </div>
    )
  } else if (!data) {
    const missing = error instanceof ApiError && error.status === 404
    content = (
      <div role="alert" className="flex flex-col items-center rounded bg-surface px-6 py-14 text-center">
        <p className="text-base font-medium text-text">{missing ? 'Quote not found' : "Couldn't load this quote"}</p>
        <p className="mt-1 text-sm text-text-muted">{missing ? 'It may have been removed, or the link is wrong.' : 'Check your connection and try again.'}</p>
        <div className="mt-4 flex gap-2">
          {missing ? null : (
            <Button variant="secondary" onClick={() => refetch()} disabled={isRefetching}>
              Try again
            </Button>
          )}
          <Link to="/quotes" className="inline-flex h-10 items-center rounded-lg bg-accent px-4 text-sm font-medium text-white lg:hover:bg-accent-hover">
            Back to quotes
          </Link>
        </div>
      </div>
    )
  } else {
    const { quote } = data
    const pending = quote.status === 'pending'
    const sent = quote.quote
    const expired = quote.status === 'sent' && sent !== undefined && sent.expiresAt <= new Date(now).toISOString()
    const badge = pending
      ? { label: 'pending', className: 'bg-warning' }
      : quote.status === 'canceled'
        ? { label: 'canceled', className: 'bg-danger' }
        : expired
          ? { label: 'expired', className: 'bg-text-muted' }
          : { label: 'active', className: 'bg-info' }
    const subtitle = pending
      ? `This quote is pending since ${formatAgo(quote.requestedAt, now)}`
      : quote.status === 'canceled'
        ? `This quote was canceled ${quote.canceledAt ? formatAgo(quote.canceledAt, now) : ''}`
        : sent
          ? expired
            ? `This quote expired ${formatAgo(sent.expiresAt, now)}`
            : `This quote expires ${formatIn(sent.expiresAt, now)}`
          : ''
    content = (
      <div className="space-y-4">
        <header>
          <h1 className="flex items-center gap-3 text-[clamp(1.75rem,1.5rem+0.8vw,2.125rem)] leading-tight font-bold text-text">
            Quote
            <span className={cn('rounded-full px-2 py-0.5 text-sm font-medium text-white', badge.className)}>{badge.label}</span>
          </h1>
          <p className="mt-1 text-lg text-text-muted">{subtitle}</p>
        </header>

        <section aria-label={pending ? 'Quote request' : 'Quote'}>
          <div className="flex min-h-11 items-center gap-1">
            <button type="button" onClick={() => setCustomerOpen(true)} className="mr-auto flex min-h-11 items-center gap-3 rounded text-[15px] text-text lg:min-h-0 lg:hover:underline">
              <UserRound size={20} className="text-text-muted" aria-hidden />
              {quote.customer.name}
            </button>
            <CustomerDialog customerId={quote.customer.id} name={quote.customer.name} open={customerOpen} onOpenChange={setCustomerOpen} />
            {pending ? null : (
              <Tip label="Share link">
                <button type="button" onClick={() => setShareOpen(true)} aria-label="Share quote link" className={iconButton}>
                  <Share2 size={20} />
                </button>
              </Tip>
            )}
            <Tip label="Chat with customer">
              <button type="button" onClick={() => setChatOpen(true)} aria-label={`Chat with ${quote.customer.name}`} className={iconButton}>
                <MessageSquareMore size={22} />
              </button>
            </Tip>
            {sent && quote.status === 'sent' && !expired && !quote.order ? (
              <Tip label="Edit quote">
                <button type="button" onClick={() => setEditOpen(true)} aria-label="Edit quote" className={iconButton}>
                  <Pencil size={20} />
                </button>
              </Tip>
            ) : null}
            <ShareLinkDialog url={new URL(data.shareUrl, window.location.origin).href} open={shareOpen} onOpenChange={setShareOpen} />
            {sent ? <EditQuoteDialog quote={quote} sent={sent} open={editOpen} onOpenChange={setEditOpen} /> : null}
            <CustomerChatDialog customer={quote.customer} thread={{ kind: 'quote', id: quote.id }} open={chatOpen} onOpenChange={setChatOpen} />
          </div>
          {pending || !sent ? <RequestCard quote={quote} /> : <QuotedItems sent={sent} eventDate={quote.eventDate} />}
        </section>

        {pending ? (
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
            <button type="button" onClick={() => setRejectOpen(true)} className={cn(actionButton.danger, 'cursor-pointer')}>
              <Ban size={18} aria-hidden />
              Reject quote
            </button>
            <button type="button" onClick={() => setAdding(true)} className={cn(actionButton.primary, 'cursor-pointer')}>
              <Plus size={18} aria-hidden />
              Add quote
            </button>
            <CancelQuoteDialog quote={quote} open={rejectOpen} onOpenChange={setRejectOpen} />
            {adding ? <AddQuoteScreen quote={quote} onClose={() => setAdding(false)} /> : null}
          </div>
        ) : (
          <>
            {quote.order ? (
              <div>
                <Link to={`/orders/${quote.order.id}`} className={actionButton.primary}>
                  View order #{quote.order.number}
                </Link>
                <p className="mt-1.5 text-center text-xs text-text-muted">This quote has been ordered.</p>
              </div>
            ) : quote.status === 'sent' && !expired ? (
              <div>
                <Link to={`/create?type=order&quote=${encodeURIComponent(quote.id)}`} className={actionButton.primary}>
                  Create order
                </Link>
                <p className="mt-1.5 text-center text-xs text-text-muted">
                  Convert this quote to a confirmed order by taking a payment. Ideal for customers in-store or over the phone.
                </p>
              </div>
            ) : null}
            <div className="space-y-4 pt-6">
              {quote.status === 'sent' && !quote.order ? (
                <Accordion title="Other Actions">
                  <div className="px-0 sm:px-4">
                    <CancelQuote quote={quote} />
                  </div>
                </Accordion>
              ) : null}
              <Accordion title="Production Notes">
                <ProductionNotes quote={quote} />
              </Accordion>
              <Accordion title="History">
                <QuoteHistory quote={quote} />
              </Accordion>
            </div>
          </>
        )}
      </div>
    )
  }

  return (
    <Tooltip.Provider delayDuration={300}>
      <div className="w-full">
        <Link
          to="/quotes"
          onClick={(e) => {
            // Back to the exact tab the user came from when possible.
            if (window.history.length > 1) {
              e.preventDefault()
              window.history.back()
            }
          }}
          className="-ml-2 mb-2 inline-flex min-h-11 items-center gap-1 rounded pr-3 text-sm text-text-muted transition-colors duration-150 active:bg-black/5 lg:hidden"
        >
          <ChevronLeft size={18} /> Quotes
        </Link>
        {content}
      </div>
    </Tooltip.Provider>
  )
}

const actionButton = {
  danger:
    'flex h-11 w-full items-center justify-center gap-2 rounded border border-danger/50 bg-surface text-sm font-medium tracking-wide text-danger uppercase transition-colors duration-150 active:bg-danger-tint aria-disabled:cursor-default lg:h-10 lg:hover:bg-danger-tint',
  primary:
    'flex h-11 w-full items-center justify-center gap-2 rounded bg-accent text-sm font-medium tracking-wide text-white uppercase shadow-sm transition-colors duration-150 active:bg-accent-hover aria-disabled:cursor-default lg:h-10 lg:hover:bg-accent-hover',
}
