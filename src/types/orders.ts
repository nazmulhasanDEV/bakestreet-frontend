import type { Cents } from '@/types/domain'

export type OrderType = 'custom' | 'standard'
export type Fulfillment = 'pickup'
export type OrderStatus = 'confirmed' | 'canceled'
export type SalesChannel = 'online' | 'in_store' | 'commercial'
export type PaymentMethod = 'card' | 'cash' | 'other'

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
  name: string
  quantity: number
  unitPrice: Cents
  options: OrderItemOption[]
  /** Product photo; null when there's none (the card shows an empty frame). */
  imageUrl: string | null
}

export interface OrderPayment {
  id: string
  method: PaymentMethod
  amount: Cents
  paidAt: string
}

export interface Order {
  id: string
  number: number
  /** Snapshot of the customer; `id` links to /customers/:id. */
  customer: { id: string; name: string; phone: string; email: string }
  type: OrderType
  fulfillment: Fulfillment
  store: Store
  status: OrderStatus
  channel: SalesChannel
  /** The pickup window. */
  dueStart: string
  dueEnd: string
  items: OrderItem[]
  total: Cents
  tip: Cents
  payments: OrderPayment[]
  /** Sum of payments, excluding tip. */
  amountPaid: Cents
  completedSteps: number
  createdAt: string
  updatedAt: string
  /** null = never printed. Printed but older than updatedAt = needs a re-print. */
  lastPrintedAt: string | null
  /** Staff-only production notes; never shown to the customer. */
  instructions: string | null
  canceledAt: string | null
}

export type OrderEventKind = 'placed' | 'payment' | 'updated' | 'printed' | 'progress' | 'instructions' | 'canceled' | 'receipt'

export interface OrderEvent {
  id: string
  kind: OrderEventKind
  /** Human-readable, e.g. "Marked Icing complete". */
  description: string
  at: string
  /** Who did it: a staff name, or "Customer" / "System". */
  actor: string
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
}

// GET /api/orders/upcoming-days?type=&fulfillment=&store=
export interface UpcomingDay {
  /** YYYY-MM-DD */
  date: string
  count: number
  total: Cents
}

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
