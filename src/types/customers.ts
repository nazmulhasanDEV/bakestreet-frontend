import type { Cents } from '@/types/domain'
import type { Order } from '@/types/orders'

export interface Customer {
  id: string
  name: string
  phone: string
  email: string
  /** Staff-only notes about the customer. */
  notes: string | null
}

export interface CustomerStats {
  /** Orders that weren't canceled. */
  orderCount: number
  totalSpend: Cents
}

// GET /api/customers/:id
export interface CustomerDetailResponse {
  customer: Customer
  stats: CustomerStats
}

// PATCH /api/customers/:id — any subset of fields
export type UpdateCustomerRequest = Partial<Pick<Customer, 'name' | 'phone' | 'email' | 'notes'>>

export interface CustomerResponse {
  customer: Customer
}

export const CUSTOMER_NOTES_MAX_LENGTH = 2000

// GET /api/customers/:id/orders?cursor=
export interface CustomerOrdersResponse {
  items: Order[]
  total: number
  nextCursor: string | null
}

export interface Quote {
  id: string
  number: number
  createdAt: string
  total: Cents
}

// GET /api/customers/:id/quotes — quotes aren't built yet, so this is always empty for now.
export interface CustomerQuotesResponse {
  items: Quote[]
  total: number
}
