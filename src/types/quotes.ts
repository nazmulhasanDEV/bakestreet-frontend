import type { CreateOrderLine } from '@/types/itemizedOrders'
import type { Cents } from '@/types/domain'
import type { OrderItem, OrderMessage } from '@/types/orders'

// ───────────── Quotes (custom cake requests the bakery prices) ─────────────

export type QuotesView = 'pending' | 'active' | 'range'

/** pending: waiting for the bakery's price. sent: quoted, waiting on the customer. canceled: withdrawn by the bakery. */
export type QuoteStatus = 'pending' | 'sent' | 'canceled'

/** The price the bakery sent back. */
export interface SentQuote {
  total: Cents
  itemCount: number
  sentAt: string
  /** Staff member who sent it. */
  sentBy: string
  /** After this the customer can no longer accept it. */
  expiresAt: string
  /** What's quoted (same shape as order items, so it carries straight into an order). */
  items: QuotedItem[]
  /** "Collect Sales Tax": tax on the taxable items, included in `total`. */
  collectTax?: boolean
  tax?: Cents
  /** How the customer may receive it. */
  pickup: boolean
  delivery: boolean
}

/** An item as Create Order takes it, kept on the quote so Edit Quote can open it again. */
export type QuoteLine = Omit<CreateOrderLine, 'options' | 'photoIds'> & {
  options?: (CreateOrderLine['options'][number] & { groupName?: string; part?: string })[]
  photoIds?: string[]
  /** For show when it's opened again (the server prices from photoIds). */
  photos?: { id: string; name: string; url: string; label: string }[]
  photoSurcharge?: Cents
}

export interface QuotedItem extends OrderItem {
  /** Missing on quotes sent before Edit Quote kept it. */
  line?: QuoteLine
}

export interface QuoteRequest {
  id: string
  number: number
  customer: { id: string; name: string; phone: string; email: string }
  /** The day the cake is for (local noon, ISO). */
  eventDate: string
  /** Inspiration photos the customer sent; the first is shown on the card. */
  photos: string[]
  /** What the customer asked for (the "Notes" on the quote page). */
  details: string
  servings: number
  /** Where the cake is going, e.g. "Wayne PA (19087)". */
  location: string
  /** What the customer hopes to spend. */
  budget: Cents
  status: QuoteStatus
  requestedAt: string
  /** Set once the quote is sent. */
  quote?: SentQuote
  /** Staff-only notes; they carry over to the order. */
  productionNotes: string | null
  canceledAt?: string
  canceledBy?: string
  /** Why staff canceled it. */
  cancelReason?: CancelReason | null
  /** With "Unable to fulfill": the note sent to the customer. */
  cancelNote?: string | null
  /** The order made from this quote (by staff, or paid on the website). Only on GET /api/quotes/:id and edits. */
  order?: { id: string; number: number } | null
}

/** The choices of the "Cancel Quote" dialog. */
export const CANCEL_REASONS = ['Duplicate', 'Rejected by customer', 'Unable to fulfill'] as const
export type CancelReason = (typeof CANCEL_REASONS)[number]

/** How long the customer has to accept a sent quote. */
export const QUOTE_DAYS = 30

// GET /api/quotes?view=pending → requests still waiting for a quote, soonest event first
// GET /api/quotes?view=active  → quotes sent that haven't expired, soonest event first
// GET /api/quotes?view=range&from=YYYY-MM-DD&to=YYYY-MM-DD → every quote with its event in the range
export interface ListQuotesResponse {
  items: QuoteRequest[]
  total: number
}

// GET /api/quotes/:id → one quote request
export interface QuoteResponse {
  quote: QuoteRequest
  /** The quote on the bakery's website, for the customer (Share Link). */
  shareUrl: string
}

// GET /api/quotes/:id/messages · POST /api/quotes/:id/messages (body: SendOrderMessageRequest) — chat with the customer about a quote
export type QuoteMessage = Omit<OrderMessage, 'orderId'> & { quoteId: string }

export interface QuoteMessagesResponse {
  messages: QuoteMessage[]
}

export interface SendQuoteMessageResponse {
  message: QuoteMessage
}

// PATCH /api/quotes/:id → { quote }   (any subset; items / date / pickup / delivery only on sent quotes)
export interface UpdateQuoteRequest {
  productionNotes?: string | null
  items?: { id?: string; name: string; quantity: number; unitPrice: Cents }[]
  /** "Edit Quote": every item, new or changed ones priced like Create Order; untouched ones kept as quoted. */
  lines?: ((QuoteLine & { quoteItemId?: string }) | { quoteItemId: string; keep: true; quantity: number })[]
  collectTax?: boolean
  /** ISO date and time. */
  expiresAt?: string
  /** YYYY-MM-DD */
  eventDate?: string
  pickup?: boolean
  delivery?: boolean
}

// POST /api/quotes/:id/cancel (body: { reason?, note? }) → { quote }   (rejects a pending request or withdraws a sent quote)
export interface CancelQuoteRequest {
  reason?: CancelReason
  /** With "Unable to fulfill": sent to the customer as a message from the bakery. */
  note?: string
}

/** The reason that asks for a note to the customer. */
export const UNABLE_TO_FULFILL: CancelReason = 'Unable to fulfill'
export const CANCEL_NOTE_MAX_LENGTH = 1000

// POST /api/quotes/:id/send → { quote }   ("Add Quote" on a pending request: priced like "+ Custom item")
export interface SendQuoteRequest {
  items: {
    /** The item type, e.g. "Cake". */
    name: string
    /** The typed price; the server adds what the chosen variants cost. */
    price: Cents
    quantity: number
    /** `amount`: what a custom option ("Add Custom Size") adds; list values cost what the list says. */
    variants: { name: string; value: string; amount?: Cents }[]
    /** Shown to the customer. */
    note: string
    /** Written on the cake. */
    inscription?: string
    /** Decor tags ("Drip", "Topper (edible)"…). */
    tags?: string[]
  }[]
}

export const PRODUCTION_NOTES_MAX_LENGTH = 2000

/** A request waiting longer than this is overdue (shown in red). */
export const QUOTE_RESPONSE_HOURS = 24
