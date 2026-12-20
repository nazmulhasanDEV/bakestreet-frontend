import type { Cents } from '@/types/domain'
import type { Fulfillment, OrderType, PaymentCard, PaymentCardBrand, PaymentMethod, RefundReason, SalesChannel } from '@/types/orders'

// GET /api/reports/end-of-day?date=YYYY-MM-DD&store=
//   The day runs from midnight to midnight in the bakery's time zone (BAKERY_TIME_ZONE), not the viewer's.
//   400 bad or missing date
export interface EndOfDayQuery {
  date: string
  /** Store ids; empty = every store. */
  store: string[]
}

/** Money and how many orders it came from. */
export interface SalesFigure {
  amount: Cents
  orderCount: number
}

export interface StationSales extends SalesFigure {
  id: string
  /** e.g. "POS.3" */
  name: string
  /**
   * The same orders split by how they were paid, only the ways that were used. Adds up to the station's figure.
   * 'cash' also holds "other" payments, as in the original report; 'unpaid' is an order without any payment yet.
   */
  byMethod: (SalesFigure & { key: 'cash' | 'card' | 'unpaid' })[]
}

export interface CustomerGroup {
  /** What they ordered on this day. */
  amount: Cents
  customerCount: number
  /** The 5 who ordered the most, highest first. */
  top: {
    id: string
    name: string
    amount: Cents
    /** All their orders up to and including this day, canceled ones left out. */
    lifetime: SalesFigure
  }[]
}

export interface EndOfDayReport {
  /** Orders placed on the day, without canceled ones; amounts are order totals (tips excluded), paid or not. */
  sales: SalesFigure & {
    /** Taken at the counter and gone with the customer, and everything else. The two add up to the total. */
    toGo: SalesFigure & { tips: Cents }
    future: SalesFigure & { tips: Cents }
    /** Highest source first: "google", "direct", "email:click:<campaign>", a website… */
    online: SalesFigure & { sources: (SalesFigure & { name: string })[] }
    /** Highest station first; stations without sales are left out. */
    inStore: SalesFigure & { stations: StationSales[] }
    commercial: SalesFigure
    /** Who placed the future orders (to-go sales are mostly walk-ins). New = never ordered before this day. */
    customers: { new: CustomerGroup; repeat: CustomerGroup }
  }
  /** Payments taken on the day, whenever the order was placed, tips included. Refunds are not taken off. */
  transactions: {
    amount: Cents
    count: number
    byMethod: { key: PaymentMethod; amount: Cents; count: number }[]
  }
}

export const CHANNEL_LABELS: Record<SalesChannel, string> = { online: 'Online', in_store: 'In-Store', commercial: 'Commercial' }

// GET /api/reports/cash-drawers?from=&to=&store=
//   Days in the bakery's time zone, as in the End of Day report.
//   400 bad or missing dates, from after to, or a range over a year
export interface CashDrawersQuery {
  from: string
  to: string
  /** Store ids; empty = every store. */
  store: string[]
}

export interface CashDrawerEntry {
  /** The payment's id. */
  id: string
  /** 'sale': a cash payment. The only kind known so far. */
  kind: 'sale'
  /** Money into the drawer; can be 0. */
  amount: Cents
  at: string
  /** The staff member who took it. */
  takenBy: string
}

export interface CashDrawerDay {
  /** The station the drawer belongs to. */
  id: string
  name: string
  badge: string
  /** The balance at the start of the day: the closing balance of the last day it was used. */
  opening: Cents
  /** Sum of the entries. */
  net: Cents
  /** opening + net */
  closing: Cents
  /** In time order. */
  entries: CashDrawerEntry[]
}

export interface CashDrawersReport {
  /** Newest first; days without cash activity are left out, and so are drawers not used that day. */
  days: { date: string; net: Cents; drawers: CashDrawerDay[] }[]
}

/** 'paid': in the bank. 'in_transit': sent, arrives on `availableOn`. */
export type PayoutStatus = 'paid' | 'in_transit'
export type PayoutColumn = 'date' | 'amount' | 'status' | 'availableOn'
export type PayoutSort = PayoutColumn | `-${PayoutColumn}`

// GET /api/reports/payouts?from=&to=&sort=&page=&pageSize=
//   Payouts dated in the range, in the bakery's time zone.
//   400 bad or missing dates, from after to, a range over a year, or a bad sort, page or pageSize
export interface PayoutsQuery {
  from: string
  to: string
  /** '-date' (newest first) unless changed. */
  sort: PayoutSort
  page: number
  pageSize: number
}

export interface Payout {
  id: string
  /** The day it was sent, YYYY-MM-DD. */
  date: string
  /** Card payments less processing fees and card refunds: the sum of its transactions' net amounts. */
  amount: Cents
  status: PayoutStatus
  /** The day it's in the bank, YYYY-MM-DD. */
  availableOn: string
}

export interface PayoutsReport {
  /** Of all payouts in the range, not just this page. */
  totalAmount: Cents
  items: Payout[]
  total: number
  page: number
  pageSize: number
}

export type PayoutTransactionColumn = 'at' | 'gross' | 'fee' | 'net'
export type PayoutTransactionSort = PayoutTransactionColumn | `-${PayoutTransactionColumn}`

// GET /api/reports/payouts/transactions?from=&to=&sort=&page=&pageSize=   ("Get detailed report")
//   Every transaction in the payouts of the range. Same checks as above.
export interface PayoutTransactionsQuery {
  /** Payout dates, not the transactions' own. */
  from: string
  to: string
  /** '-at' (newest first) unless changed. */
  sort: PayoutTransactionSort
  page: number
  pageSize: number
}

export interface PayoutTransaction {
  /** The payment's or refund's id. */
  id: string
  payoutId: string
  at: string
  /** What was charged; negative for a refund. */
  gross: Cents
  /** The processor's fee; 0 for a refund (the payment's fee isn't given back). */
  fee: Cents
  /** gross − fee */
  net: Cents
}

export interface PayoutTransactionsReport {
  items: PayoutTransaction[]
  total: number
  page: number
  pageSize: number
}

// GET /api/reports/refunds?from=&to=&store=&page=&pageSize=
//   Refunds given in the range, in the bakery's time zone, oldest first; every payment method.
//   400 bad or missing dates, from after to, a range over a year, or a bad page or pageSize
export interface RefundsQuery {
  from: string
  to: string
  /** Store ids; empty = every store. */
  store: string[]
  page: number
  pageSize: number
}

export interface RefundRow {
  id: string
  orderId: string
  orderNumber: number
  at: string
  /** What was given back, as a positive amount. */
  amount: Cents
  /** The staff member who issued it. */
  by: string
  reason: RefundReason
  /** '' when nothing was written. */
  note: string
  /** null for a walk-in. */
  customerName: string | null
}

export interface RefundsReport {
  /** Of all refunds in the range, not just this page. */
  totalAmount: Cents
  items: RefundRow[]
  total: number
  page: number
  pageSize: number
}

/** The payment methods told apart in the Transaction report. 'other' = not recorded what it was. */
export type LedgerMethod = 'card' | 'cash' | 'gift_card' | 'check' | 'other'
export type LedgerColumn = 'at' | 'gross' | 'fee' | 'net'
export type LedgerSort = LedgerColumn | `-${LedgerColumn}`

// GET /api/reports/transactions?from=&to=&store=&station=&sort=&page=&pageSize=
//   Every payment taken in the range, in the bakery's time zone. Refunds are not in it (they have their own report).
//   Same checks as the payouts; unknown stores or stations simply match nothing.
export interface LedgerQuery {
  from: string
  to: string
  /** Store ids and station ids; empty = all. */
  store: string[]
  station: string[]
  /** '-at' (newest first) unless changed. */
  sort: LedgerSort
  page: number
  pageSize: number
}

export interface LedgerTransaction {
  /** The payment's id. */
  id: string
  orderId: string
  orderNumber: number
  at: string
  /** What was paid, tip included. */
  gross: Cents
  /** The processor's fee; 0 unless paid by card. */
  fee: Cents
  /** gross − fee */
  net: Cents
  method: LedgerMethod
  /** Paid on the website, without staff or a register. */
  online: boolean
  card: PaymentCard | null
  /** The staff member who took it; null online. */
  staff: string | null
  /** The register's name, e.g. "POS.3"; null when there was none. */
  station: string | null
}

export interface LedgerReport {
  /** Of the whole range, not just this page. */
  totalAmount: Cents
  /** Card and cash always, the others only when they were used; they add up to the total. */
  byMethod: { key: LedgerMethod; amount: Cents; count: number }[]
  items: LedgerTransaction[]
  total: number
  page: number
  pageSize: number
}

// ── Reports → Sales ──
// Item Sales, Revenue Recognition and Sales Tax count an order on the day it's due (pickup, delivery or counter sale),
// in the bakery's time zone, wherever it stands. Same 400s as the other reports.

export type ItemSalesColumn = 'sales' | 'quantity' | 'name'
export type ItemSalesSort = ItemSalesColumn | `-${ItemSalesColumn}`

// GET /api/reports/item-sales?from=&to=&store=&sort=&page=&pageSize=
// GET /api/reports/item-sales/items?key=&…   one item's order lines: the same answer as /api/production/items
export interface ItemSalesQuery {
  from: string
  to: string
  /** Store ids; empty = every store. */
  store: string[]
  /** '-sales' (highest first) unless changed. */
  sort: ItemSalesSort
  page: number
  pageSize: number
}

export interface ItemSalesRow {
  /** The catalog item's id, or the name for what isn't in the catalog. Two catalog items can have the same name. */
  id: string
  name: string
  /** A "+ Custom item" line; the name is then the item type. */
  custom: boolean
  imageUrl: string | null
  quantity: number
  /** Quantity × price, before discounts and tax. */
  sales: Cents
}

export interface ItemSalesReport {
  items: ItemSalesRow[]
  total: number
  page: number
  pageSize: number
}

export interface RevenueFigures {
  /** The items' price. */
  subtotal: Cents
  delivery: Cents
  discount: Cents
  tips: Cents
  tax: Cents
  /** Nothing charges one yet: always 0. */
  convenienceFee: Cents
  /** subtotal + delivery − discount + tips + tax + convenienceFee. Refunds are not taken off. */
  total: Cents
  /** Given back on these orders, whenever that was. */
  refunds: Cents
}

export interface RevenueFilters {
  from: string
  to: string
  /** Each empty = all. */
  type: OrderType[]
  fulfillment: Fulfillment[]
  store: string[]
}

export type RevenueDayColumn = 'date' | 'orders' | 'total' | 'refunds'
export type RevenueDaySort = RevenueDayColumn | `-${RevenueDayColumn}`

// GET /api/reports/revenue?from=&to=&type=&fulfillment=&store=&sort=&page=&pageSize=
export interface RevenueQuery extends RevenueFilters {
  /** '-date' (newest first) unless changed. */
  sort: RevenueDaySort
  page: number
  pageSize: number
}

export interface RevenueDay extends RevenueFigures {
  /** YYYY-MM-DD */
  date: string
  orders: number
}

export interface RevenueReport {
  /** Of the whole range, not just this page. */
  totalAmount: Cents
  orderCount: number
  /** Every day of the range in order, also those without orders. */
  chart: { date: string; total: Cents }[]
  /** Only days with orders. */
  items: RevenueDay[]
  total: number
  page: number
  pageSize: number
}

export type RevenueOrderColumn = 'at' | 'total' | 'refunds'
export type RevenueOrderSort = RevenueOrderColumn | `-${RevenueOrderColumn}`

// GET /api/reports/revenue/orders?…   the orders behind it ("All Orders")
export interface RevenueOrdersQuery extends RevenueFilters {
  /** '-at' (newest first) unless changed. */
  sort: RevenueOrderSort
  page: number
  pageSize: number
}

export interface RevenueOrder extends RevenueFigures {
  id: string
  number: number
  /** When it was placed. */
  at: string
  /** null for a walk-in. */
  customerName: string | null
}

export interface RevenueOrdersReport {
  items: RevenueOrder[]
  total: number
  page: number
  pageSize: number
}

// GET /api/reports/sales-tax?from=&to=&store=
export interface SalesTaxQuery {
  from: string
  to: string
  store: string[]
}

export interface SalesTaxFigures {
  /** The items' price less discount; delivery and tips are left out. */
  applicableSales: Cents
  collected: Cents
  refunded: Cents
  /** collected − refunded */
  net: Cents
}

export interface SalesTaxReport {
  /** One per rate, "No Tax" first. */
  rates: (SalesTaxFigures & { id: string; name: string; /** 0.06 = 6% */ rate: number })[]
  total: SalesTaxFigures
}

// GET /api/reports/sales-summary?from=YYYY-MM-DDTHH:mm&to=…&store=
//   Times on the bakery's clock, both minutes included.
export interface SalesSummaryQuery {
  from: string
  to: string
  store: string[]
}

export interface RegisterSummary {
  id: string
  /** e.g. "POS.1" */
  name: string
  /** Orders placed there in the window, without canceled ones: their totals (tax included, tips not). */
  sales: Cents
  tips: { toGo: Cents; future: Cents }
  taxes: Cents
  /** Payments taken there in the window, whenever the order was placed. */
  card: { amount: Cents; count: number; /** A–Z */ brands: { brand: PaymentCardBrand; amount: Cents; count: number }[] }
  /** null for a register that never took cash. */
  cash: { amount: Cents; count: number; opening: Cents; /** opening + amount */ expected: Cents } | null
  /** Gift cards, checks…, only those used. */
  others: { key: LedgerMethod; amount: Cents; count: number }[]
  collected: { amount: Cents; count: number }
}

export interface SalesSummaryReport {
  /** The registers added up; online and commercial orders have none and are not in it. */
  sales: Cents
  tips: Cents
  taxes: Cents
  collected: Cents
  /** Registers with sales or payments in the window, in their own order. */
  registers: RegisterSummary[]
}
