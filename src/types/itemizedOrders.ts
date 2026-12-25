import type { Cents } from '@/types/domain'
import type { DeliveryProvider } from '@/types/orders'
import type { CardSummary, QuickChargeCustomer, QuickChargeResponse } from '@/types/quickCharge'

// POST /api/orders → 201 { order, total, collected, change, description }
// An itemized order from Send Invoice / Create Order, charged now. The server reprices every line from the catalog.

export interface CreateOrderLine {
  itemId: string
  quantity: number
  /** One per option group, in the item's order. choiceId null = a CUSTOM choice (name + price typed in). */
  options: { groupId: string; choiceId: string | null; name: string; price: Cents }[]
  notes: { specialRequest: string; inscription: string }
  /** Photo library ids (e.g. the edible image). */
  photoIds: string[]
  /** The catalog setting or the cart line's override. */
  taxable: boolean
  /** "+ Custom item" lines (itemId "custom"): not in the catalog, so the name and price come from the cashier. */
  custom?: {
    name: string
    price: Cents
    /**
     * The item type's variants as answered, e.g. [{ name: "Size", value: "Jumbo" }]. A value from the list costs what the
     * list says (the server looks it up); `amount` is only used for a custom one ("Add Custom Size").
     */
    variants: { name: string; value: string; amount?: Cents }[]
    tags: string[]
  }
}

interface Window {
  /** YYYY-MM-DD, local */
  date: string
  startHour: number
  endHour: number
}

export type CreateOrderFulfillment =
  | ({ type: 'pickup'; storeId: string } & Window)
  | ({
      type: 'delivery'
      address: string
      unit: string | null
      instructions: string | null
      provider: DeliveryProvider
      fee: Cents
    } & Window)

export type ChargePaymentType = 'full' | 'deposit'

export interface CreateOrderRequest {
  /** Which page it came from. */
  source: 'invoice' | 'order'
  /** "Create order" on a sent quote: the items are the quote's, at the quoted prices (`lines` is ignored). */
  quoteId?: string
  lines: CreateOrderLine[]
  fulfillment: CreateOrderFulfillment
  customer: QuickChargeCustomer | null
  ccEmail: string | null
  /** Only "full" for now; deposits aren't available yet. */
  paymentType: ChargePaymentType
  payment: { method: 'card'; card: CardSummary } | { method: 'cash'; tendered: Cents }
}

export type CreateOrderResponse = QuickChargeResponse

export const MAX_ORDER_LINES = 100
