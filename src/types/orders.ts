import type { Cents } from '@/types/domain'

export type OrderType = 'custom' | 'standard'
/** 'to-go' is a counter sale: the customer leaves with it, so there's no pickup window, kitchen copy or progress. */
export type Fulfillment = 'pickup' | 'delivery' | 'to-go'

export type DeliveryProvider = 'in_house'
export const DELIVERY_PROVIDERS: { value: DeliveryProvider; label: string }[] = [{ value: 'in_house', label: 'In-house' }]

export interface DeliveryDetails {
  address: string
  /** Apt, suite or unit. */
  unit: string | null
  /** e.g. "leave with concierge, call me when you arrive" */
  instructions: string | null
  provider: DeliveryProvider
  /** Delivery charge, added to the order total. */
  fee: Cents
}
export type OrderStatus = 'confirmed' | 'canceled'
export type SalesChannel = 'online' | 'in_store' | 'commercial'
export type PaymentMethod = 'card' | 'cash' | 'other'

/** Where an in-store sale was rung up. */
export type StationId = 'pos_1' | 'pos_2' | 'pos_3' | 'pos_pl1' | 'pos_pl2' | 'pos_pl3' | 'pos_pl4' | 'virtual'

export interface Station {
  id: StationId
  /** e.g. "POS.1", "Virtual POS" */
  name: string
  /** A physical register, or a staff device (phone/computer) acting as one. */
  kind: 'terminal' | 'virtual'
  /** Short label for the badge, e.g. "P1". */
  badge: string
}

/** Order Progress steps, in order. `completedSteps` counts how many are done (0–4). */
export const PROGRESS_STEPS = ['Baking', 'Icing', 'Decorating', 'Review'] as const

export interface Store {
  id: string
  /** Street line, e.g. "604 W. Lancaster Ave." */
  name: string
  /** e.g. "Bryn Mawr, PA" */
  city: string
  zip: string
}

export interface OrderItemOption {
  /** Printed as [LABEL], e.g. "SIZE", "FLAVOR", "NOTES". */
  label: string
  value: string
  /** Upcharge this choice added to the unit price, if any. */
  priceDelta?: Cents
}

export interface OrderItem {
  id: string
  /** The catalog item it was ordered from; missing for custom items and keypad amounts. Planner → Production adds up by it. */
  itemId?: string | null
  name: string
  quantity: number
  unitPrice: Cents
  options: OrderItemOption[]
  /** Product photo; null when there's none (see `kind` for what the card shows instead). */
  imageUrl: string | null
  /**
   * 'charge' is an amount typed on the keypad, not a product: an empty frame. A product without a photo gets a grey picture icon.
   * 'custom' is a "+ Custom item" line, priced by hand; its name is the item type ("Cake").
   */
  kind?: 'product' | 'charge' | 'custom'
  /** Sales tax was charged on it. */
  taxable?: boolean
  /** Finished in production (missing = not yet). A completed order counts all of its items as finished. */
  completed?: boolean
}

export interface OrderPayment {
  id: string
  method: PaymentMethod
  amount: Cents
  paidAt: string
  /** Who took it: the staff member at the counter, or the customer for online orders. */
  takenBy: string
  /** Card payments: which card. Missing when it isn't known (e.g. a standalone terminal). */
  card?: PaymentCard
  /** 'other' payments: what it was. Missing = not recorded. */
  tender?: 'gift_card' | 'check'
}

export type PaymentCardBrand = 'visa' | 'mastercard' | 'amex' | 'discover' | 'unknown'
export interface PaymentCard {
  brand: PaymentCardBrand
  last4: string
}

/** 'cancel' and 'adjustment' are only seen in the Refunds report; staff can't choose them. */
export type RefundReason = 'mistake' | 'change' | 'delay' | 'other' | 'cancel' | 'adjustment'

/** The reason in a word, for lists. */
export const REFUND_REASON_NAMES: Record<RefundReason, string> = {
  mistake: 'Mistake',
  change: 'Change',
  delay: 'Delay',
  other: 'Other',
  cancel: 'Cancel',
  adjustment: 'Adjustment',
}

/** What staff choose from in Refund Payment. */
export const REFUND_REASONS: { value: RefundReason; label: string }[] = [
  { value: 'mistake', label: 'Mistake - order incorrectly made' },
  { value: 'change', label: 'Change - items changed or removed' },
  { value: 'delay', label: 'Delay - order not fulfilled on time' },
  { value: 'other', label: 'Other' },
]

/** What can still be refunded: everything paid (tips included) less earlier refunds. */
export const refundableAmount = (order: Pick<Order, 'payments' | 'refunds'>): Cents =>
  order.payments.reduce((s, p) => s + p.amount, 0) - (order.refunds ?? []).reduce((s, r) => s + r.amount, 0)

export interface OrderRefund {
  id: string
  amount: Cents
  reason: RefundReason
  note: string
  refundedAt: string
  /** Staff member who issued it. */
  refundedBy: string
}

export interface Order {
  id: string
  number: number
  /**
   * Snapshot of the customer; `id` links to /customers/:id.
   * An anonymous counter sale is { id: null, name: 'Walk-In', phone: '', email: '' } and has no profile.
   */
  customer: { id: string | null; name: string; phone: string; email: string }
  type: OrderType
  fulfillment: Fulfillment
  /** The fulfilling store (pickup location, or where a delivery leaves from). */
  store: Store
  /** Set when fulfillment is 'delivery'. */
  delivery: DeliveryDetails | null
  status: OrderStatus
  channel: SalesChannel
  /** In-store orders only: the station that took the sale. */
  station: StationId | null
  /** Online orders only: where the visit came from, e.g. "google", "direct", "email:click:<campaign>", "www.bing.com". Missing = direct. */
  source?: string | null
  /** The pickup or delivery window. To-go has one time instead: the hour of the sale, in both fields. */
  dueStart: string
  dueEnd: string
  items: OrderItem[]
  /** Sales tax charged on the order (0 for orders placed before tax was tracked). */
  tax: Cents
  /** Taken off the items' price, before tax is added. Missing = none. */
  discount?: Cents
  /** Items less discount, plus tax and any delivery fee (tip excluded). */
  total: Cents
  tip: Cents
  payments: OrderPayment[]
  /** Sum of payments, excluding tip. */
  amountPaid: Cents
  /** Money given back (Payment Details → refund). Missing on orders saved before refunds existed. */
  refunds?: OrderRefund[]
  completedSteps: number
  createdAt: string
  updatedAt: string
  /** null = never printed. Printed but older than updatedAt = needs a re-print. */
  lastPrintedAt: string | null
  /** Staff-only production notes; never shown to the customer. */
  instructions: string | null
  canceledAt: string | null
}

export type OrderEventKind =
  | 'placed'
  | 'payment'
  | 'updated'
  | 'printed'
  | 'progress'
  | 'instructions'
  | 'canceled'
  | 'receipt'
  | 'fulfillment'
  | 'refund'

export interface OrderEvent {
  id: string
  kind: OrderEventKind
  /** Human-readable, e.g. "Marked Icing complete". */
  description: string
  at: string
  /** Who did it: a staff name, or "Customer" / "System". */
  actor: string
}

// POST /api/orders/:id/refunds → 201 { order }   (only on completed orders; up to what's been paid and not yet refunded)
export interface RefundOrderRequest {
  amount: Cents
  reason: RefundReason
  note: string
}

// GET /api/orders/:id/transfers → card payments paid out to the bakery's bank (cash and other payments aren't transferred)
export interface OrderTransfer {
  paymentId: string
  /** "Terminal Payment" (card at the counter) or "Online Payment". */
  label: string
  /** The payment, tip included. */
  amount: Cents
  /** Processing fee kept back. */
  fee: Cents
  /** amount − fee: what goes to the bank. */
  net: Cents
  initiatedAt: string
}

export interface OrderTransfersResponse {
  transfers: OrderTransfer[]
}

// GET /api/orders/:id
export interface OrderDetailResponse {
  order: Order
  /** Newest first. */
  history: OrderEvent[]
}

// PATCH /api/orders/:id
export interface UpdateOrderRequest {
  instructions: string | null
}

export const ORDER_INSTRUCTIONS_MAX_LENGTH = 1000

/** Pickup windows are whole hours inside store hours: start 7am–6pm, end 8am–7pm. */
export const PICKUP_HOURS = { open: 7, close: 19 } as const

// PUT /api/orders/:id/fulfillment → { order }
export interface UpdateFulfillmentRequest {
  type: Exclude<Fulfillment, 'to-go'>
  /** YYYY-MM-DD, local */
  date: string
  /** 24h hour the pickup window starts / ends. */
  startHour: number
  endHour: number
  storeId: string
  /** Required when type is 'delivery'. */
  delivery?: DeliveryDetails
}

export const DELIVERY_FEE_MAX: Cents = 50_000

// GET /api/stores
export interface StoresResponse {
  stores: Store[]
}

// POST /api/orders/:id/cancel → { order }

// GET /api/settings/store-policy
export interface StorePolicy {
  /** Explains where customers see the policy. */
  intro: string
  sections: { title: string; body: string }[]
}

// POST /api/orders/:id/receipt → 202
export type ReceiptChannel = 'email' | 'text'

export interface SendReceiptRequest {
  channel: ReceiptChannel
}

export interface SendReceiptResponse {
  /** The email address or phone number it went to. */
  sentTo: string
}

export interface OrderMessageAttachment {
  name: string
  type: string
  size: number
  /** data: URL of the file contents. */
  url: string
}

/** A message between the bakery and the customer, about one order. */
export interface OrderMessage {
  id: string
  orderId: string
  author: 'staff' | 'customer'
  authorName: string
  body: string
  attachment: OrderMessageAttachment | null
  createdAt: string
}

/** A chat message as the chat box shows it (about an order or a quote). */
export type ChatMessage = Omit<OrderMessage, 'orderId'>

export const ORDER_MESSAGE_MAX_LENGTH = 1000
export const ORDER_MESSAGE_ATTACHMENT_MAX_BYTES = 1024 * 1024
export const ORDER_MESSAGE_ATTACHMENT_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'application/pdf'] as const

// GET /api/orders/:id/messages
export interface OrderMessagesResponse {
  messages: OrderMessage[]
}

// POST /api/orders/:id/messages → 201 { message }
export interface SendOrderMessageRequest {
  body: string
  attachment: OrderMessageAttachment | null
}

export interface SendOrderMessageResponse {
  message: OrderMessage
}

// GET /api/settings/payments
export interface PaymentSettings {
  /** A card reader is paired for in-store card payments. */
  cardReaderConfigured: boolean
}

// GET /api/settings/messaging
export interface MessagingSettings {
  /** Text (SMS) receipts need a messaging number set up in Settings. */
  smsConfigured: boolean
}

export type OrdersView = 'recent' | 'upcoming' | 'canceled' | 'range'
export type RecentRange = 'today' | '1d' | '2d' | '3d'

export interface OrderFilters {
  type: OrderType[]
  fulfillment: Fulfillment[]
  store: string[]
  status: OrderStatus[]
}

// GET /api/orders?view=&range=&date=&from=&to=&type=&fulfillment=&store=&status=&cursor=&limit=
export interface ListOrdersParams extends OrderFilters {
  view: OrdersView
  /** recent only */
  range?: RecentRange
  /** upcoming only: YYYY-MM-DD */
  date?: string
  /** range only: YYYY-MM-DD, inclusive */
  from?: string
  to?: string
  /** Orders per page: 20 unless set, at most 50. */
  limit?: number
  cursor?: string | null
}

export interface ListOrdersResponse {
  items: Order[]
  /** Orders matching the view and filters, across all pages. */
  total: number
  nextCursor: string | null
  /** All confirmed orders still to come (not filtered). */
  futureCount: number
}

export interface FilterOption<T extends string = string> {
  value: T
  label: string
}

// GET /api/orders/filters
export interface OrderFilterOptions {
  types: FilterOption<OrderType>[]
  fulfillments: FilterOption<Fulfillment>[]
  stores: FilterOption[]
  statuses: FilterOption<OrderStatus>[]
  /** Registers, for the reports' "Pos" filter. */
  stations: FilterOption<StationId>[]
}

// GET /api/orders/upcoming-days?type=&fulfillment=&store=
export interface UpcomingDay {
  /** YYYY-MM-DD */
  date: string
  count: number
  total: Cents
}

// GET /api/orders/upcoming-days?type=&fulfillment=&store=
// GET /api/orders/range-days?from=&to=&type=&fulfillment=&store=   (Date Range tab; only days with orders)
export interface UpcomingDaysResponse {
  days: UpcomingDay[]
}

// PUT /api/orders/:id/progress
export interface UpdateOrderProgressRequest {
  completedSteps: number
}

// POST /api/orders/:id/printed (after the user confirms the print worked)
export type PrintLayout = 'compact' | 'expanded'

export interface MarkOrderPrintedRequest {
  layout: PrintLayout
}

export interface OrderResponse {
  order: Order
}

// GET /api/settings/printing
export interface PrintingSettings {
  receiptPrinterConfigured: boolean
}
