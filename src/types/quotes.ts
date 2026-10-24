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
  items: OrderItem[]
  /** How the customer may receive it. */
  pickup: boolean
  delivery: boolean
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
}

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
  /** YYYY-MM-DD */
  eventDate?: string
  pickup?: boolean
  delivery?: boolean
}

// POST /api/quotes/:id/cancel → { quote }   (sent quotes only)

export const PRODUCTION_NOTES_MAX_LENGTH = 2000

/** A request waiting longer than this is overdue (shown in red). */
export const QUOTE_RESPONSE_HOURS = 24
