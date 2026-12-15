import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import * as Tooltip from '@radix-ui/react-tooltip'
import {
  Cake,
  ChevronDown,
  ChevronLeft,
  CircleCheck,
  Loader2,
  MessageSquareMore,
  Pencil,
  Printer,
  UserRound,
} from 'lucide-react'
import { PageFooter } from '@/components/layout/PageFooter'
import { Button } from '@/components/ui/Button'
import { ActionButton, iconButton, Section, Tip } from '@/components/ui/DetailSection'
import { ResponsiveDialog } from '@/components/ui/ResponsiveDialog'
import { Skeleton } from '@/components/ui/Skeleton'
import { FULFILLMENT_LABELS, formatAgo, formatDueWindow, formatLongDateTime, fulfillmentPlace } from '@/components/orders/format'
import { CustomerChatDialog } from '@/components/orders/CustomerChatDialog'
import { OrderItemLine } from '@/components/orders/OrderItemLine'
import { DetailedReceiptDialog } from '@/components/orders/DetailedReceiptDialog'
import { RefundDialog } from '@/components/orders/RefundDialog'
import { TransfersDialog } from '@/components/orders/TransfersDialog'
import { OrderProgressDialog } from '@/components/orders/OrderProgressDialog'
import { PrintOrderFlow } from '@/components/orders/PrintOrderFlow'
import {
  useCancelOrder,
  useMessagingSettings,
  useOrder,
  useSendReceipt,
  useStorePolicy,
  useUpdateInstructions,
} from '@/components/orders/useOrders'
import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/money'
import { ApiError } from '@/services/http'
import { DELIVERY_PROVIDERS, ORDER_INSTRUCTIONS_MAX_LENGTH, PROGRESS_STEPS, type Order, type OrderEvent } from '@/types/orders'
import { atBakery } from '@/lib/time'

const titleDate = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'long', day: 'numeric', year: 'numeric' })
const pickupDate = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })

const lower = (window: string) => window.replace(/AM|PM|NOON/g, (m) => (m === 'NOON' ? 'noon' : m.toLowerCase()))

// ───────────────────────── Building blocks ─────────────────────────

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 px-4 py-3 sm:grid-cols-2 sm:gap-4">
      <dt className="text-xs tracking-widest text-text-muted uppercase">{label}</dt>
      <dd className="text-sm text-text">{children}</dd>
    </div>
  )
}

function Accordion({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="rounded bg-surface">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-14 w-full items-center justify-between rounded px-4 text-left text-[15px] text-text transition-colors duration-150 active:bg-black/5 lg:hover:bg-bg"
      >
        {title}
        <ChevronDown size={18} className={cn('text-text-muted transition-transform duration-200', open && 'rotate-180')} />
      </button>
      {open ? (
        <div className="mx-4 border-t border-border-subtle pt-4 pb-5 text-sm text-text-muted">{children}</div>
      ) : null}
    </div>
  )
}

// ───────────────────────── Sections ─────────────────────────

/** Long receipt (Transactions): the icon supplied with the design. */
function ReceiptLongIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M19.5 3.5 18 2l-1.5 1.5L15 2l-1.5 1.5L12 2l-1.5 1.5L9 2 7.5 3.5 6 2v14H3v3c0 1.66 1.34 3 3 3h12c1.66 0 3-1.34 3-3V2zM15 20H6c-.55 0-1-.45-1-1v-1h10zm4-1c0 .55-.45 1-1 1s-1-.45-1-1v-3H8V5h11z" />
      <path d="M9 7h6v2H9zm7 0h2v2h-2zm-7 3h6v2H9zm7 0h2v2h-2z" />
    </svg>
  )
}

/** Bank (Transfers): the outline icon supplied with the design. */
function LandmarkIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M10 18v-7" />
      <path d="M11.119 2.205a2 2 0 0 1 1.762 0l7.84 3.846A.5.5 0 0 1 20.5 7h-17a.5.5 0 0 1-.22-.949z" />
      <path d="M14 18v-7" />
      <path d="M18 18v-7" />
      <path d="M3 22h18" />
      <path d="M6 18v-7" />
    </svg>
  )
}

/** Dollar in circling arrows (Refund): the filled icon supplied with the design. */
function CurrencyExchangeIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12.89 11.1c-1.78-.59-2.64-.96-2.64-1.9 0-1.02 1.11-1.39 1.81-1.39 1.31 0 1.79.99 1.9 1.34l1.58-.67c-.15-.45-.82-1.92-2.54-2.24V5h-2v1.26c-2.48.56-2.49 2.86-2.49 2.96 0 2.27 2.25 2.91 3.35 3.31 1.58.56 2.28 1.07 2.28 2.03 0 1.13-1.05 1.61-1.98 1.61-1.82 0-2.34-1.87-2.4-2.09l-1.66.67c.63 2.19 2.28 2.78 2.9 2.96V19h2v-1.24c.4-.09 2.9-.59 2.9-3.22 0-1.39-.61-2.61-3.01-3.44M3 21H1v-6h6v2H4.52c1.61 2.41 4.36 4 7.48 4 4.97 0 9-4.03 9-9h2c0 6.08-4.92 11-11 11-3.72 0-7.01-1.85-9-4.67zm-2-9C1 5.92 5.92 1 12 1c3.72 0 7.01 1.85 9 4.67V3h2v6h-6V7h2.48C17.87 4.59 15.12 3 12 3c-4.97 0-9 4.03-9 9z" />
    </svg>
  )
}

function PaymentSection({ order }: { order: Order }) {
  const [open, setOpen] = useState(false)
  const [transfersOpen, setTransfersOpen] = useState(false)
  const [refundOpen, setRefundOpen] = useState(false)
  const [refunded, setRefunded] = useState<number | null>(null)
  const refundedTotal = (order.refunds ?? []).reduce((sum, r) => sum + r.amount, 0)
  const balance = Math.max(0, order.total - order.amountPaid)
  const subtotal = order.items.reduce((s, i) => s + i.quantity * i.unitPrice, 0)
  return (
    <Section
      title="Payment Details"
      actions={
        <>
          <Tip label="Transactions">
            <Link to={`/orders/${encodeURIComponent(order.id)}/transactions`} aria-label="Transactions" className={iconButton}>
              <ReceiptLongIcon />
            </Link>
          </Tip>
          <Tip label="Transfers">
            <button type="button" onClick={() => setTransfersOpen(true)} aria-label="Transfers" className={iconButton}>
              <LandmarkIcon />
            </button>
          </Tip>
          {/* Finished orders can be refunded. */}
          {order.status !== 'canceled' && order.completedSteps >= PROGRESS_STEPS.length ? (
            <Tip label="Refund">
              <button type="button" onClick={() => setRefundOpen(true)} aria-label="Refund" className={iconButton}>
                <CurrencyExchangeIcon />
              </button>
            </Tip>
          ) : null}
        </>
      }
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-12 w-full items-center justify-between border-b border-border-subtle px-4 text-left transition-colors duration-150 active:bg-black/5 lg:hover:bg-bg"
      >
        <span className="text-xs font-medium tracking-widest text-text uppercase">Total</span>
        <span className="flex items-center gap-1 text-sm text-text tabular">
          {formatMoney(order.total)}
          <ChevronDown size={16} className={cn('transition-transform duration-200', open && 'rotate-180')} aria-hidden />
        </span>
      </button>
      {open ? (
        <dl className="space-y-1 border-b border-border-subtle bg-bg/60 px-4 py-3 text-xs">
          <div className="flex justify-between">
            <dt className="text-text-muted">Items subtotal ({order.items.length})</dt>
            <dd className="text-text tabular">{formatMoney(subtotal)}</dd>
          </div>
          {order.discount ? (
            <div className="flex justify-between">
              <dt className="text-text-muted">Discount</dt>
              <dd className="text-text tabular">({formatMoney(order.discount)})</dd>
            </div>
          ) : null}
          {order.tax > 0 ? (
            <div className="flex justify-between">
              <dt className="text-text-muted">Sales tax</dt>
              <dd className="text-text tabular">{formatMoney(order.tax)}</dd>
            </div>
          ) : null}
          {order.delivery ? (
            <div className="flex justify-between">
              <dt className="text-text-muted">Delivery</dt>
              <dd className="text-text tabular">{formatMoney(order.delivery.fee)}</dd>
            </div>
          ) : null}
          {order.tip > 0 ? (
            <div className="flex justify-between">
              <dt className="text-text-muted">Tip (paid with the order, not part of the total)</dt>
              <dd className="text-text tabular">{formatMoney(order.tip)}</dd>
            </div>
          ) : null}
        </dl>
      ) : null}
      <dl className="space-y-2 px-4 py-3 text-xs">
        <div className="flex justify-between">
          <dt className="tracking-widest text-text-muted uppercase">Amount Paid</dt>
          <dd className="text-text-muted tabular">{formatMoney(order.amountPaid)}</dd>
        </div>
        {refundedTotal > 0 ? (
          <div className="flex justify-between">
            <dt className="tracking-widest text-text-muted uppercase">Refunded</dt>
            <dd className="text-text-muted tabular">−{formatMoney(refundedTotal)}</dd>
          </div>
        ) : null}
        <div className="flex justify-between">
          <dt className="tracking-widest text-text-muted uppercase">Balance Due</dt>
          <dd className={cn('tabular', balance > 0 ? 'font-medium text-danger' : 'text-warning')}>{formatMoney(balance)}</dd>
        </div>
      </dl>
      {refunded !== null ? (
        <p role="status" className="border-t border-border-subtle px-4 py-2.5 text-sm text-success">
          Refunded {formatMoney(refunded)}.
        </p>
      ) : null}
      <TransfersDialog orderId={order.id} open={transfersOpen} onOpenChange={setTransfersOpen} />
      <RefundDialog order={order} open={refundOpen} onOpenChange={setRefundOpen} onRefunded={setRefunded} />
    </Section>
  )
}

function ProductionSection({ order, onProgress, onPrint }: { order: Order; onProgress: () => void; onPrint: () => void }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const update = useUpdateInstructions(order.id)
  const complete = order.completedSteps >= PROGRESS_STEPS.length

  function startEditing() {
    setDraft(order.instructions ?? '')
    update.reset()
    setEditing(true)
  }

  return (
    <Section
      title="Production"
      actions={
        <>
          {order.status === 'canceled' || order.fulfillment === 'to-go' ? null : (
            <Tip label={`Order progress: ${order.completedSteps} of ${PROGRESS_STEPS.length}`}>
              <button
                type="button"
                onClick={onProgress}
                aria-label={`Order progress, ${order.completedSteps} of ${PROGRESS_STEPS.length} steps done`}
                className={iconButton}
              >
                <span className={cn('flex size-7 items-center justify-center rounded-full', complete ? 'border-2 border-success text-success' : 'bg-border-subtle')}>
                  <Cake size={14} />
                </span>
              </button>
            </Tip>
          )}
          {order.fulfillment === 'to-go' ? null : <ActionButton label="Print order" icon={<Printer size={18} />} onClick={onPrint} />}
          <ActionButton label="Edit instructions" icon={<Pencil size={16} />} onClick={startEditing} />
        </>
      }
    >
      <div className="px-4 py-3">
        <p className="text-xs tracking-widest text-text-muted uppercase" id="instructions-label">
          Instructions
        </p>
        {editing ? (
          <form
            className="mt-2 space-y-2"
            onSubmit={(e) => {
              e.preventDefault()
              update.mutate(draft.trim() || null, { onSuccess: () => setEditing(false) })
            }}
          >
            <textarea
              aria-labelledby="instructions-label"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={ORDER_INSTRUCTIONS_MAX_LENGTH}
              rows={4}
              autoFocus
              placeholder="Add order-specific instructions for your staff."
              className="block w-full resize-y rounded border border-border bg-surface px-3 py-2 text-base text-text outline-none transition-colors duration-150 focus:border-accent md:text-sm"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-text-muted tabular">
                {draft.length}/{ORDER_INSTRUCTIONS_MAX_LENGTH} · Staff only, not visible to the customer
              </span>
              <div className="flex gap-2">
                <Button type="button" variant="ghost" onClick={() => setEditing(false)} disabled={update.isPending} className="h-11 lg:h-9">
                  Cancel
                </Button>
                <Button type="submit" disabled={update.isPending} className="h-11 lg:h-9">
                  {update.isPending ? <Loader2 size={16} className="animate-spin" /> : null}
                  Save
                </Button>
              </div>
            </div>
            {update.isError ? (
              <p role="alert" className="text-xs text-danger">
                {update.error instanceof ApiError ? update.error.message : "Couldn't save. Please try again."}
              </p>
            ) : null}
          </form>
        ) : order.instructions ? (
          <p className="mt-1 text-sm whitespace-pre-wrap text-text">{order.instructions}</p>
        ) : (
          <p className="mt-1 text-sm text-text-muted">
            Add order-specific instructions for your staff. This is for internal use only and will not be visible to the customer.
          </p>
        )}
      </div>
    </Section>
  )
}

function ReceiptActions({ order }: { order: Order }) {
  const send = useSendReceipt(order.id)
  const { data: messaging } = useMessagingSettings(true)
  const [previewOpen, setPreviewOpen] = useState(false)
  const smsReady = messaging?.smsConfigured ?? false

  const channelButton =
    'flex h-11 items-center justify-center gap-2 rounded text-sm font-medium tracking-wide uppercase transition-colors duration-150 lg:h-10'

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => send.mutate('email')}
          disabled={send.isPending || !order.customer.email}
          title={order.customer.email ? undefined : 'This customer has no email address'}
          className={cn(channelButton, 'border border-border text-text-muted active:bg-black/5 disabled:opacity-60 lg:hover:bg-bg lg:hover:text-text')}
        >
          {send.isPending && send.variables === 'email' ? <Loader2 size={16} className="animate-spin" /> : null}
          Email
        </button>
        {smsReady ? (
          <button
            type="button"
            onClick={() => send.mutate('text')}
            disabled={send.isPending || !order.customer.phone}
            className={cn(channelButton, 'border border-border text-text-muted active:bg-black/5 disabled:opacity-60 lg:hover:bg-bg lg:hover:text-text')}
          >
            {send.isPending && send.variables === 'text' ? <Loader2 size={16} className="animate-spin" /> : null}
            Text
          </button>
        ) : (
          <Tip label="Text receipts need a messaging number set up in Settings">
            <button type="button" aria-disabled="true" aria-label="Text (needs a messaging number in Settings)" className={cn(channelButton, 'cursor-default bg-border text-text-muted')}>
              Text
            </button>
          </Tip>
        )}
      </div>
      <p className="text-center text-xs">Ideal for a quick itemized summary of the payment details</p>
      <p role="status" aria-live="polite" className={cn('text-center text-xs', send.isError ? 'text-danger' : 'text-success')}>
        {send.isSuccess
          ? `Receipt ${send.variables === 'email' ? 'emailed' : 'texted'} to ${send.data.sentTo}`
          : send.isError
            ? send.error instanceof ApiError
              ? send.error.message
              : "Couldn't send the receipt. Please try again."
            : ''}
      </p>
      <button
        type="button"
        onClick={() => setPreviewOpen(true)}
        className={cn(channelButton, 'mt-2 w-full border border-border text-text-muted active:bg-black/5 lg:hover:bg-bg lg:hover:text-text')}
      >
        Print detailed receipt
      </button>
      <p className="text-center text-xs">
        Print a comprehensive receipt with all the order details - ideal for large, future orders with many customizations. Prints
        on an A4 page or larger.
      </p>
      <DetailedReceiptDialog order={order} open={previewOpen} onOpenChange={setPreviewOpen} />
    </div>
  )
}

function History({ events }: { events: OrderEvent[] }) {
  return (
    <ol className="space-y-3">
      {events.map((e) => (
        <li key={e.id} className="relative border-l-2 border-border-subtle pl-3">
          <p className="text-sm text-text">{e.description}</p>
          <p className="text-xs text-text-muted">
            {formatLongDateTime(e.at)} ({formatAgo(e.at)}) · {e.actor}
          </p>
        </li>
      ))}
    </ol>
  )
}

function StorePolicyText() {
  const { data, isPending, isError, refetch } = useStorePolicy(true)
  if (isPending) return <Skeleton className="h-16 w-full" />
  if (isError && !data) {
    return (
      <p role="alert">
        Couldn't load the store policy.{' '}
        <button type="button" onClick={() => refetch()} className="min-h-11 text-accent underline underline-offset-2">
          Retry
        </button>
      </p>
    )
  }
  return (
    <div className="space-y-4 text-text">
      <p className="text-xs text-text-muted">{data.intro}</p>
      {data.sections.map((section) => (
        <section key={section.title} className="space-y-2">
          <h3 className="font-semibold">{section.title}</h3>
          <p className="leading-6">{section.body}</p>
        </section>
      ))}
    </div>
  )
}

function CancelOrderDialog({ order, open, onOpenChange }: { order: Order; open: boolean; onOpenChange: (open: boolean) => void }) {
  const cancel = useCancelOrder(order.id)
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) cancel.reset()
        onOpenChange(next)
      }}
      title="Cancel this order?"
      footer={
        <div className="grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={cancel.isPending} className="h-11">
            Keep order
          </Button>
          <button
            type="button"
            onClick={() => cancel.mutate(undefined, { onSuccess: () => onOpenChange(false) })}
            disabled={cancel.isPending}
            className="flex h-11 items-center justify-center gap-2 rounded-lg bg-danger text-sm font-medium text-white transition-opacity duration-150 active:opacity-90 disabled:opacity-60 lg:hover:opacity-90"
          >
            {cancel.isPending ? <Loader2 size={16} className="animate-spin" /> : null}
            Cancel order
          </button>
        </div>
      }
    >
      <div className="space-y-2 px-6 py-6 text-[15px] text-text-muted">
        <p>
          {order.customer.name}'s pickup on {pickupDate.format(atBakery(order.dueStart))} will move to Canceled orders and its
          production progress will be cleared.
        </p>
        {cancel.isError ? (
          <p role="alert" className="text-sm text-danger">
            {cancel.error instanceof ApiError ? cancel.error.message : "Couldn't cancel the order. Please try again."}
          </p>
        ) : null}
      </div>
    </ResponsiveDialog>
  )
}

// ───────────────────────── Page ─────────────────────────

function DetailsSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading order">
      <Skeleton className="h-8 w-80 max-w-full" />
      <Skeleton className="h-4 w-full max-w-lg" />
      {[20, 36, 24, 20].map((h, i) => (
        <Skeleton key={i} className="w-full rounded" style={{ height: `${h * 4}px` }} />
      ))}
    </div>
  )
}

export function OrderDetails() {
  const { id = '' } = useParams()
  const { data, isPending, error, refetch, isRefetching } = useOrder(id)
  const [progressOpen, setProgressOpen] = useState(false)
  const [printing, setPrinting] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [chatOpen, setChatOpen] = useState(false)

  let content: ReactNode
  if (isPending) {
    content = <DetailsSkeleton />
  } else if (!data) {
    const missing = error instanceof ApiError && error.status === 404
    content = (
      <div role="alert" className="flex flex-col items-center rounded bg-surface px-6 py-14 text-center">
        <p className="text-base font-medium text-text">{missing ? 'Order not found' : "Couldn't load this order"}</p>
        <p className="mt-1 text-sm text-text-muted">
          {missing ? 'It may have been removed, or the link is wrong.' : 'Check your connection and try again.'}
        </p>
        <div className="mt-4 flex gap-2">
          {missing ? null : (
            <Button variant="secondary" onClick={() => refetch()} disabled={isRefetching}>
              Try again
            </Button>
          )}
          <Link to="/orders" className="inline-flex h-10 items-center rounded-lg bg-accent px-4 text-sm font-medium text-white lg:hover:bg-accent-hover">
            Back to orders
          </Link>
        </div>
      </div>
    )
  } else {
    const { order, history } = data
    const canceled = order.status === 'canceled'
    const completed = !canceled && order.completedSteps >= PROGRESS_STEPS.length
    content = (
      <div className="space-y-6">
        {completed ? (
          <p role="status" className="flex items-center gap-3 rounded bg-success-tint px-4 py-3 text-sm text-text">
            <CircleCheck size={20} className="shrink-0 text-success" aria-hidden />
            This order has been completed!
          </p>
        ) : null}
        <header>
          <h1 className="text-[clamp(1.375rem,1.2rem+0.8vw,1.75rem)] leading-tight font-bold text-text">
            {FULFILLMENT_LABELS[order.fulfillment]} Order • {titleDate.format(atBakery(order.dueStart)).replace(',', '')}
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            Manage all aspects of this order, including communication with customer, payments, add-ons, order updates &amp; more..
          </p>
          {canceled ? (
            <p role="status" className="mt-3 rounded bg-danger-tint px-4 py-2 text-sm text-danger">
              This order was canceled{order.canceledAt ? ` on ${formatLongDateTime(order.canceledAt)}` : ''}.
            </p>
          ) : null}
        </header>

        <div className="grid items-start gap-6 xl:grid-cols-2">
          <div className="space-y-6">
            <Section
              title="Customer"
              actions={
                // A walk-in has no profile.
                order.customer.id ? (
                  <Tip label="Customer profile">
                    <Link to={`/customers/${order.customer.id}`} aria-label={`Open ${order.customer.name}'s profile`} className={iconButton}>
                      <UserRound size={18} />
                    </Link>
                  </Tip>
                ) : null
              }
            >
              <div className="px-4 py-3">
                <p className="text-base font-semibold text-text">{order.customer.name}</p>
                {order.customer.phone ? (
                  <a href={`tel:${order.customer.phone.replace(/[^\d+]/g, '')}`} className="block py-3 text-sm text-text lg:py-0 lg:hover:underline">
                    {order.customer.phone}
                  </a>
                ) : null}
                {order.customer.email ? (
                  <a href={`mailto:${order.customer.email}`} className="block py-3 text-sm text-info lg:py-0 lg:hover:underline">
                    {order.customer.email}
                  </a>
                ) : null}
              </div>
            </Section>

            <Section
              title="Order Details"
              actions={
                <>
                  {order.customer.phone || order.customer.email ? (
                    <ActionButton label="Message the customer" icon={<MessageSquareMore size={18} />} onClick={() => setChatOpen(true)} />
                  ) : null}
                  {order.status === 'canceled' || order.fulfillment === 'to-go' ? null : (
                <Tip label="Edit order">
                  <Link to={`/orders/${order.id}/edit`} aria-label="Edit order" className={iconButton}>
                    <Pencil size={16} />
                  </Link>
                </Tip>
              )}
                </>
              }
            >
              <ul className="py-1">
                {order.items.map((item) => (
                  <OrderItemLine key={item.id} item={item} />
                ))}
              </ul>
              <dl className="border-t border-border-subtle py-2">
                <Row label={order.fulfillment === 'to-go' ? 'Store' : `${order.fulfillment} address`}>
                  {fulfillmentPlace(order).line1}
                  {fulfillmentPlace(order).line2 ? (
                    <>
                      <br />
                      {fulfillmentPlace(order).line2}
                    </>
                  ) : null}
                </Row>
                {order.fulfillment === 'delivery' && order.delivery ? (
                  <>
                    {order.delivery.instructions ? <Row label="Delivery instructions">{order.delivery.instructions}</Row> : null}
                    <Row label="Delivery provider">
                      {DELIVERY_PROVIDERS.find((p) => p.value === order.delivery!.provider)?.label} · {formatMoney(order.delivery.fee)}
                    </Row>
                  </>
                ) : null}
                <Row label={`${FULFILLMENT_LABELS[order.fulfillment]} date & time`}>
                  {pickupDate.format(atBakery(order.dueStart))} [{lower(formatDueWindow(order))}]
                </Row>
              </dl>
            </Section>

            <PaymentSection order={order} />
          </div>

          <div className="space-y-6">
            <ProductionSection order={order} onProgress={() => setProgressOpen(true)} onPrint={() => setPrinting(true)} />

            <div className="space-y-4">
              <Accordion title="Store Policy">
                <StorePolicyText />
              </Accordion>
              <Accordion title="Receipt">
                <ReceiptActions order={order} />
              </Accordion>
              <Accordion title="History">
                <History events={history} />
              </Accordion>
            </div>

            <div className="space-y-3 pt-2 text-center">
              {/* Completed orders can be refunded, not canceled. */}
              {canceled || completed ? null : (
                <button
                  type="button"
                  onClick={() => setCancelOpen(true)}
                  className="h-11 w-full rounded border border-danger/50 bg-surface text-sm font-medium tracking-wide text-danger uppercase transition-colors duration-150 active:bg-danger-tint lg:h-9 lg:hover:bg-danger-tint"
                >
                  Cancel this order
                </button>
              )}
              <p className="text-xs text-text-muted">
                {canceled && order.canceledAt
                  ? `This order was canceled on ${formatLongDateTime(order.canceledAt)} (${formatAgo(order.canceledAt)})`
                  : `This order was confirmed on ${formatLongDateTime(order.createdAt)} (${formatAgo(order.createdAt)})`}
              </p>
            </div>
          </div>
        </div>

        {progressOpen ? <OrderProgressDialog order={order} open onOpenChange={setProgressOpen} /> : null}
        {printing ? <PrintOrderFlow order={order} onDone={() => setPrinting(false)} /> : null}
        <CancelOrderDialog order={order} open={cancelOpen} onOpenChange={setCancelOpen} />
        <CustomerChatDialog customer={order.customer} thread={{ kind: 'order', id: order.id }} open={chatOpen} onOpenChange={setChatOpen} />
      </div>
    )
  }

  return (
    <Tooltip.Provider delayDuration={300}>
      <div className="w-full">
        <Link
          to="/orders"
          onClick={(e) => {
            // Return to the exact tab/filters the user came from when possible.
            if (window.history.length > 1) {
              e.preventDefault()
              window.history.back()
            }
          }}
          className="-ml-2 mb-2 inline-flex min-h-11 items-center gap-1 rounded pr-3 text-sm text-text-muted transition-colors duration-150 active:bg-black/5 lg:hidden"
        >
          <ChevronLeft size={18} /> Orders
        </Link>
        {content}
        <PageFooter />
      </div>
    </Tooltip.Provider>
  )
}
