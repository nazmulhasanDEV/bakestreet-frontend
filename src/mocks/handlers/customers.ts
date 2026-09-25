import { http, HttpResponse } from 'msw'
import { getDb, save } from '@/mocks/db'
import { allOrders } from '@/mocks/handlers/orders'
import { errorResponse, isEmptyDataForced, simulateNetwork } from '@/mocks/utils'
import {
  CUSTOMER_NOTES_MAX_LENGTH,
  type Customer,
  type CustomerDetailResponse,
  type CustomerOrdersResponse,
  type CustomerQuotesResponse,
  type CustomerResponse,
  type UpdateCustomerRequest,
} from '@/types/customers'

const PAGE_SIZE = 20

function findCustomer(id: unknown): Customer | undefined {
  return getDb().customers.find((c) => c.id === id)
}

const notFound = () => errorResponse(404, 'This customer no longer exists.')

function customerOrders(id: string) {
  return isEmptyDataForced() ? [] : allOrders().filter((o) => o.customer.id === id)
}

/** "+1 (610) 555-0123" from any input with 10 digits (optionally with a leading 1). */
function normalizePhone(raw: string): string | null {
  let digits = raw.replace(/\D/g, '')
  if (digits.length === 11 && digits.startsWith('1')) digits = digits.slice(1)
  if (digits.length !== 10) return null
  return `+1 (${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
}

export const customerHandlers = [
  http.get('/api/customers/:id', async ({ params }) => {
    const failure = await simulateNetwork()
    if (failure) return failure

    const customer = findCustomer(params.id)
    if (!customer) return notFound()
    const active = customerOrders(customer.id).filter((o) => o.status !== 'canceled')
    return HttpResponse.json<CustomerDetailResponse>({
      customer,
      stats: { orderCount: active.length, totalSpend: active.reduce((s, o) => s + o.total, 0) },
    })
  }),

  http.patch('/api/customers/:id', async ({ params, request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure

    const customer = findCustomer(params.id)
    if (!customer) return notFound()
    let input: UpdateCustomerRequest
    try {
      input = (await request.json()) as UpdateCustomerRequest
    } catch {
      return errorResponse(400, 'Request body must be JSON.')
    }

    const fieldErrors: Record<string, string> = {}
    const next = { ...customer }
    if (input.name !== undefined) {
      const name = String(input.name).trim()
      if (!name) fieldErrors.name = 'Name is required.'
      else if (name.length > 80) fieldErrors.name = 'Name can be at most 80 characters.'
      else next.name = name
    }
    if (input.phone !== undefined) {
      const phone = normalizePhone(String(input.phone))
      if (!phone) fieldErrors.phone = 'Enter a 10-digit US phone number.'
      else next.phone = phone
    }
    if (input.email !== undefined) {
      const email = String(input.email).trim().toLowerCase()
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fieldErrors.email = 'Enter a valid email address.'
      else if (getDb().customers.some((c) => c.id !== customer.id && c.email === email)) {
        fieldErrors.email = 'Another customer already uses this email.'
      } else next.email = email
    }
    if (input.notes !== undefined) {
      const notes = input.notes === null ? null : String(input.notes).trim() || null
      if (notes && notes.length > CUSTOMER_NOTES_MAX_LENGTH) {
        fieldErrors.notes = `Notes can be at most ${CUSTOMER_NOTES_MAX_LENGTH} characters.`
      } else next.notes = notes
    }
    if (Object.keys(fieldErrors).length > 0) {
      const duplicate = fieldErrors.email?.startsWith('Another')
      return errorResponse(duplicate ? 409 : 400, Object.values(fieldErrors)[0]!, fieldErrors)
    }

    Object.assign(customer, next)
    // Orders keep a snapshot of the customer's contact details; keep them in step.
    for (const order of getDb().orders) {
      if (order.customer.id === customer.id) {
        order.customer = { id: customer.id, name: customer.name, phone: customer.phone, email: customer.email }
      }
    }
    save()
    return HttpResponse.json<CustomerResponse>({ customer })
  }),

  http.get('/api/customers/:id/orders', async ({ params, request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure

    const customer = findCustomer(params.id)
    if (!customer) return notFound()
    const offset = Number(new URL(request.url).searchParams.get('cursor') ?? 0)
    if (!Number.isInteger(offset) || offset < 0) return errorResponse(400, 'Invalid "cursor".')
    const orders = customerOrders(customer.id).sort((a, b) => b.dueStart.localeCompare(a.dueStart))
    const next = offset + PAGE_SIZE
    return HttpResponse.json<CustomerOrdersResponse>({
      items: orders.slice(offset, next),
      total: orders.length,
      nextCursor: next < orders.length ? String(next) : null,
    })
  }),

  http.get('/api/customers/:id/quotes', async ({ params }) => {
    const failure = await simulateNetwork()
    if (failure) return failure
    if (!findCustomer(params.id)) return notFound()
    return HttpResponse.json<CustomerQuotesResponse>({ items: [], total: 0 })
  }),
]
