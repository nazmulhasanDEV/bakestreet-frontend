import { http, HttpResponse } from 'msw'
import { getDb, save, StorageFullError } from '@/mocks/db'
import { STORES, WALK_IN } from '@/mocks/data/orders'
import { dayKey, parseDay, recordEvent } from '@/mocks/handlers/orders'
import { phoneKey, storedPhone } from '@/mocks/phone'
import { errorResponse, simulateNetwork } from '@/mocks/utils'
import type { Customer } from '@/types/customers'
import { DELIVERY_FEE_MAX, PICKUP_HOURS, type Order, type OrderPayment, type PaymentMethod } from '@/types/orders'
import {
  QUICK_CHARGE_MAX,
  SALES_TAX_RATE,
  type QuickChargeCustomer,
  type QuickChargeRequest,
  type QuickChargeResponse,
} from '@/types/quickCharge'

export const BRAND_LABELS = { visa: 'Visa', mastercard: 'Mastercard', amex: 'Amex', discover: 'Discover', unknown: 'Card' }
/** Card test number 4000 0000 0000 0002 simulates a decline, as with most processors. */
export const DECLINE_LAST4 = '0002'

const money = (c: number) => `$${(c / 100).toFixed(2)}`

/** Existing customer by phone or email, a new one from what was entered, or an anonymous walk-in. */
export function resolveCustomer(input: QuickChargeCustomer | null): Order['customer'] {
  const db = getDb()
  const name = [input?.firstName.trim(), input?.lastName.trim()].filter(Boolean).join(' ')
  const phone = input?.phone ? (storedPhone(input.phone) ?? '') : ''
  const key = phone ? phoneKey(phone) : null
  const email = input?.email.trim().toLowerCase() ?? ''
  const existing = db.customers.find((c) => (key && phoneKey(c.phone) === key) || (email && c.email === email))
  if (existing) return existing
  if (name || phone || email) {
    const created: Customer = { id: `cus_${crypto.randomUUID()}`, name: name || 'Customer', phone, email, notes: null }
    db.customers.push(created)
    return created
  }
  return WALK_IN
}

export const quickChargeHandlers = [
  http.post('/api/quick-charges', async ({ request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure

    let input: QuickChargeRequest
    try {
      input = (await request.json()) as QuickChargeRequest
    } catch {
      return errorResponse(400, 'Request body must be JSON.')
    }

    // ── Amount ──
    if (!Number.isInteger(input.subtotal) || input.subtotal < 1 || input.subtotal > QUICK_CHARGE_MAX) {
      return errorResponse(400, 'Enter an amount from $0.01 to $99,999.99.')
    }

    // ── Fulfillment ──
    const f = input.fulfillment
    const today = dayKey(new Date())
    let storeId = STORES[0]!.id
    let deliveryFee = 0
    let day: Date | null = null
    if (f?.type === 'pickup' || f?.type === 'delivery') {
      day = parseDay(f.date ?? null)
      if (!day) return errorResponse(400, 'Choose a valid date.', { date: 'Choose a valid date.' })
      if (dayKey(day) < today) return errorResponse(400, 'Pick today or a later date.', { date: 'Pick today or a later date.' })
    }
    if (f?.type === 'pickup') {
      if (!STORES.some((s) => s.id === f.storeId)) return errorResponse(400, 'Choose a pickup location.', { storeId: 'Choose a pickup location.' })
      storeId = f.storeId
    } else if (f?.type === 'delivery') {
      if (typeof f.address !== 'string' || f.address.trim().length < 5) {
        return errorResponse(400, 'Enter the delivery address.', { address: 'Enter the delivery address.' })
      }
      if (!Number.isInteger(f.fee) || f.fee < 0 || f.fee > DELIVERY_FEE_MAX) {
        return errorResponse(400, `Enter a delivery fee from $0 to $${DELIVERY_FEE_MAX / 100}.`, { fee: 'Invalid delivery fee.' })
      }
      deliveryFee = f.fee
    } else if (f?.type !== 'to-go') {
      return errorResponse(400, 'Choose pickup, delivery or to-go.')
    }

    // ── Customer ──
    const c = input.customer
    if (c) {
      if (c.phone && !storedPhone(c.phone)) return errorResponse(400, 'Enter a valid phone number.', { phone: 'Enter a valid phone number.' })
      if (c.email?.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email.trim())) {
        return errorResponse(400, 'Enter a valid email address.', { email: 'Enter a valid email address.' })
      }
    }

    // ── Money (the server's numbers win) ──
    const tax = Math.round(input.subtotal * SALES_TAX_RATE)
    const total = input.subtotal + tax + deliveryFee

    // ── Payment ──
    const p = input.payment
    const now = new Date()
    let collected = total
    let change = 0
    let method: PaymentMethod = 'other'
    let description = ''
    let details: Pick<OrderPayment, 'card' | 'tender'> = {}
    if (p?.method === 'card') {
      const card = p.card
      const expired = !card || card.expYear < now.getFullYear() || (card.expYear === now.getFullYear() && card.expMonth < now.getMonth() + 1)
      if (!card || !/^\d{4}$/.test(card.last4) || !Number.isInteger(card.expMonth) || card.expMonth < 1 || card.expMonth > 12) {
        return errorResponse(400, 'Enter valid card details.')
      }
      if (expired) return errorResponse(402, 'This card has expired.')
      if (card.last4 === DECLINE_LAST4) return errorResponse(402, 'Your card was declined. Try another card or payment method.')
      method = 'card'
      details = { card: { brand: card.brand, last4: card.last4 } }
      description = `${BRAND_LABELS[card.brand] ?? 'Card'} ending ${card.last4}`
    } else if (p?.method === 'cash') {
      if (!Number.isInteger(p.tendered) || p.tendered < total) {
        return errorResponse(400, `Tendered cash must cover the ${money(total)} due.`, { tendered: 'Not enough cash tendered.' })
      }
      method = 'cash'
      change = p.tendered - total
      description = change > 0 ? `Cash · ${money(change)} change` : 'Cash'
    } else if (p?.method === 'invoice') {
      const name = [c?.firstName.trim(), c?.lastName.trim()].filter(Boolean).join(' ')
      if (!name || !c?.phone) {
        return errorResponse(400, 'Customer details like name, phone are required to send an invoice.', { customer: 'Name and phone required.' })
      }
      collected = 0
      description = `Invoice sent to ${storedPhone(c.phone)}${c.email.trim() ? ` and ${c.email.trim()}` : ''}`
    } else if (p?.method === 'check' || p?.method === 'gift_card' || p?.method === 'standalone_terminal') {
      if (p.referenceId && p.referenceId.length > 60) return errorResponse(400, 'Reference ID can be at most 60 characters.')
      method = p.method === 'standalone_terminal' ? 'card' : 'other'
      if (p.method !== 'standalone_terminal') details = { tender: p.method }
      const label = { check: 'Check', gift_card: 'Gift card', standalone_terminal: 'Standalone terminal' }[p.method]
      description = p.referenceId ? `${label} · Ref ${p.referenceId}` : label
    } else {
      return errorResponse(400, 'Choose a payment method.')
    }

    // ── Record the sale ──
    const db = getDb()
    const customersBefore = db.customers.length
    const customer = resolveCustomer(c)
    const store = STORES.find((s) => s.id === storeId)!
    const number = Math.max(0, ...db.orders.map((o) => o.number)) + 1
    // To-go: one time, the hour of the sale. Pickup/delivery have a date but no time yet, so the window is store hours.
    const dueStart = day ? new Date(day.getFullYear(), day.getMonth(), day.getDate(), PICKUP_HOURS.open) : new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours())
    const dueEnd = day ? new Date(day.getFullYear(), day.getMonth(), day.getDate(), PICKUP_HOURS.close) : dueStart
    const payments: OrderPayment[] =
      collected > 0 ? [{ id: `pay_${crypto.randomUUID()}`, method, amount: collected, paidAt: now.toISOString(), takenBy: getDb().user.name, ...details }] : []

    const order: Order = {
      id: `ord_${number}`,
      number,
      customer: { id: customer.id, name: customer.name, phone: customer.phone, email: customer.email },
      type: 'standard',
      fulfillment: f.type,
      store,
      delivery:
        f.type === 'delivery'
          ? { address: f.address.trim(), unit: f.unit?.trim() || null, instructions: f.instructions?.trim() || null, provider: 'in_house', fee: f.fee }
          : null,
      status: 'confirmed',
      channel: 'in_store',
      station: 'virtual',
      dueStart: dueStart.toISOString(),
      dueEnd: dueEnd.toISOString(),
      items: [{ id: `item_${number}_1`, name: 'Quick charge', quantity: 1, unitPrice: input.subtotal, options: [], imageUrl: null, kind: 'charge', taxable: true }],
      tax,
      total,
      tip: 0,
      payments,
      amountPaid: collected,
      // To-go leaves the counter now.
      completedSteps: f.type === 'to-go' ? 4 : 0,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      lastPrintedAt: null,
      instructions: null,
      canceledAt: null,
    }
    db.orders.push(order)
    if (p.method === 'invoice') recordEvent(order, 'receipt', description)

    try {
      save()
    } catch (error) {
      db.orders.pop()
      db.customers.length = customersBefore
      if (error instanceof StorageFullError) return errorResponse(507, 'Demo storage is full. Reset the demo data from the dev panel.')
      throw error
    }

    return HttpResponse.json<QuickChargeResponse>({ order, total, collected, change, description }, { status: 201 })
  }),
]
