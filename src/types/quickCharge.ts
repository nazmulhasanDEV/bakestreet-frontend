import type { Cents } from '@/types/domain'
import type { Order } from '@/types/orders'

/** How the customer paid. check / gift_card are recorded as "other"; standalone_terminal as "card". */
export type QuickChargeMethod = 'card' | 'cash' | 'invoice' | 'check' | 'gift_card' | 'standalone_terminal'

export type CardBrand = 'visa' | 'mastercard' | 'amex' | 'discover' | 'unknown'

/**
 * What leaves the browser for a card payment. Never the full number or CVC: the real backend
 * must take cards through the payment processor's hosted fields (e.g. Stripe Elements) instead.
 */
export interface CardSummary {
  brand: CardBrand
  last4: string
  expMonth: number
  /** Four digits, e.g. 2028 */
  expYear: number
}

export type QuickChargeFulfillment =
  | { type: 'to-go' }
  | { type: 'pickup'; storeId: string; date: string }
  | { type: 'delivery'; date: string; address: string; unit: string | null; instructions: string | null; fee: Cents }

export interface QuickChargeCustomer {
  /** International E.164, e.g. "+447911123456"; empty when none was given. */
  phone: string
  firstName: string
  lastName: string
  email: string
}

// POST /api/quick-charges → 201
export interface QuickChargeRequest {
  /** The keypad amount, before tax and delivery. */
  subtotal: Cents
  fulfillment: QuickChargeFulfillment
  customer: QuickChargeCustomer | null
  payment:
    | { method: 'card'; card: CardSummary }
    | { method: 'cash'; tendered: Cents }
    | { method: 'invoice' }
    | { method: 'check' | 'gift_card' | 'standalone_terminal'; referenceId: string | null }
}

export interface QuickChargeResponse {
  order: Order
  /** Tax + delivery, as the server computed it. */
  total: Cents
  /** What was collected now (0 for an invoice). */
  collected: Cents
  /** Cash only. */
  change: Cents
  /** e.g. "Visa ending 4242", "Cash", "Invoice sent to (610) 555-0123" */
  description: string
}

/** Pennsylvania state sales tax; the real rate belongs in the store's settings. */
export const SALES_TAX_RATE = 0.06
export const QUICK_CHARGE_MAX: Cents = 9_999_999
