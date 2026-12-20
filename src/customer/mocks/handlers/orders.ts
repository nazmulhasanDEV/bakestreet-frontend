import { http, HttpResponse } from 'msw'
import { HOME } from '@/customer/mocks/data/home'
import { errorResponse, simulateNetwork } from '@/customer/mocks/utils'
import type { Account, Cart, CartLine, ChatMessage, CustomerOrder, CustomerQuote, MyOrdersResponse, OrderedItem, PayBalanceRequest, SendMessageRequest } from '@/customer/types/storefront'
import { addDays, bakeryDay } from '@/lib/time'

// The order, quote and My orders pages. Orders are the ones paid for in this browser (the checkout saves them); the
// quote "sample" is already priced, to try PROCEED TO CHECKOUT; any other is the request sent from Get Quote.

function read<T>(key: string, empty: T): T {
  try {
    return (JSON.parse(localStorage.getItem(key) ?? 'null') as T | null) ?? empty
  } catch {
    return empty
  }
}
const write = (key: string, value: unknown) => localStorage.setItem(key, JSON.stringify(value))

/** An order as the checkout saves it (storefront.ts). */
interface SavedOrder {
  id: string
  createdAt: string
  storeId: string
  date: string
  time: string
  customer: { firstName: string; lastName: string; email: string; phone: string }
  lines: CartLine[]
  total: number
  paid: number
  card: { brand: string; last4: string }
  balance?: { at: string; card: { brand: string; last4: string } }
}

const ORDERS = 'bakeryhouse.orders'
const savedOrders = () => read<SavedOrder[]>(ORDERS, [])

const items = (lines: CartLine[]): OrderedItem[] =>
  lines.map((l) => ({ id: l.id, name: l.name, quantity: l.quantity, imageUrl: l.imageUrl, options: l.choices.map((c) => ({ label: c.name, value: c.values.join(', ') })), total: l.unitPrice * l.quantity }))

const cardName = (c: { brand: string; last4: string }) => `${c.brand} •••• ${c.last4}`

function orderOut(o: SavedOrder): CustomerOrder {
  const store = HOME.locations.find((l) => l.id === o.storeId) ?? HOME.locations[0]!
  const rest = o.total - o.paid
  return {
    id: o.id,
    number: savedOrders().findIndex((x) => x.id === o.id) + 1,
    status: o.date < bakeryDay() ? 'completed' : 'open',
    name: `${o.customer.firstName} ${o.customer.lastName.charAt(0).toUpperCase()}.`,
    pickupCode: o.customer.phone.slice(-4),
    placedAt: o.createdAt,
    items: items(o.lines),
    fulfillment: { type: 'pickup', date: o.date, time: o.time, street: store.street, cityLine: store.cityLine, address: null, instructions: null },
    payment: { subtotal: o.total, discount: 0, delivery: 0, tip: 0, tax: 0, total: o.total, paid: o.balance ? o.total : o.paid, due: o.balance ? 0 : rest, dueDate: addDays(o.date, -7), refunded: 0 },
    payments: [{ id: `${o.id}-1`, method: cardName(o.card), amount: o.paid, at: o.createdAt }, ...(o.balance ? [{ id: `${o.id}-2`, method: cardName(o.balance.card), amount: rest, at: o.balance.at }] : [])],
    refunds: [],
    canMessage: o.date >= addDays(bakeryDay(), -3),
  }
}

interface SavedQuote {
  id: string
  status: string
  pics: string[]
  firstName: string
  date: string
  details: string
  servings: number
  budget: number
  location: { description: string }
}

function quoteOut(id: string): CustomerQuote | null {
  if (id === 'sample')
    return {
      id,
      status: 'active',
      firstName: 'June',
      eventDate: addDays(bakeryDay(), 14),
      photos: [],
      details: 'Blue instead of pink',
      servings: 24,
      location: 'Bryn Mawr PA (19010)',
      budget: 15_000,
      expiresAt: new Date(Date.now() + 5 * 86_400_000).toISOString(),
      items: [{ id: 'q1', name: 'Custom Cake', quantity: 1, imageUrl: null, options: [{ label: 'SIZE', value: 'Serves 24' }, { label: 'FLAVOR', value: 'Vanilla' }, { label: 'DECORATION', value: 'As discussed, see request photos' }], total: 13_500 }],
      pickup: true,
      delivery: true,
      orderId: null,
    }
  const q = read<SavedQuote[]>('bakeryhouse.quotes', []).find((x) => x.id === id && x.status === 'verified')
  if (!q) return null
  return { id, status: 'pending', firstName: q.firstName, eventDate: q.date, photos: q.pics.filter((p) => p.startsWith('/')), details: q.details, servings: q.servings, location: q.location.description, budget: q.budget * 100, expiresAt: null, items: [], pickup: false, delivery: false, orderId: null }
}

const chatKey = (about: unknown, id: unknown) => `bakeryhouse.chat.${String(about)}.${String(id)}`
const exists = (about: unknown, id: string) => (about === 'orders' ? savedOrders().some((o) => o.id === id) : quoteOut(id) !== null)

const ACCOUNT = 'bakeryhouse.account'
const accountOf = (email: string): Account | null => {
  const o = savedOrders().find((x) => x.customer.email.toLowerCase() === email)
  return o ? { name: `${o.customer.firstName} ${o.customer.lastName}`, email } : null
}

const chatHandlers = (about: 'orders' | 'quotes') => [
  http.get(`/api/storefront/${about}/:id/messages`, async ({ params }) => {
    await simulateNetwork()
    if (!exists(about, String(params.id))) return errorResponse(404, "We couldn't find this chat.")
    return HttpResponse.json({ messages: read<ChatMessage[]>(chatKey(about, params.id), []) })
  }),

  http.post(`/api/storefront/${about}/:id/messages`, async ({ params, request }) => {
    await simulateNetwork()
    if (!exists(about, String(params.id))) return errorResponse(404, "We couldn't find this chat.")
    const { body, attachment } = (await request.json()) as SendMessageRequest
    if (!body?.trim() && !attachment) return errorResponse(400, 'Type a message or attach a file.')
    const message: ChatMessage = { id: crypto.randomUUID(), author: 'customer', body: body.trim(), attachment: attachment ?? null, createdAt: new Date().toISOString() }
    const key = chatKey(about, params.id)
    write(key, [...read<ChatMessage[]>(key, []), message])
    return HttpResponse.json({ message }, { status: 201 })
  }),
]

export const orderHandlers = [
  http.get('/api/storefront/orders/:id', async ({ params }) => {
    await simulateNetwork()
    const order = savedOrders().find((o) => o.id === params.id)
    return order ? HttpResponse.json<CustomerOrder>(orderOut(order)) : errorResponse(404, "We couldn't find this order.")
  }),

  http.post('/api/storefront/orders/:id/payment', async ({ params, request }) => {
    await simulateNetwork()
    const all = savedOrders()
    const order = all.find((o) => o.id === params.id)
    if (!order) return errorResponse(404, "We couldn't find this order.")
    const { amount, card } = (await request.json()) as PayBalanceRequest
    const { due } = orderOut(order).payment
    if (!due) return errorResponse(409, 'This order is already paid in full.')
    if (amount !== due) return errorResponse(409, 'The amount due has changed. Please refresh the page and try again.')
    if (!/^\d{4}$/.test(card?.last4 ?? '') || card.last4 === '0002') return errorResponse(402, 'Your card could not be charged. Please check the card details.')
    order.balance = { at: new Date().toISOString(), card }
    write(ORDERS, all)
    return HttpResponse.json<CustomerOrder>(orderOut(order))
  }),

  http.get('/api/storefront/quotes/:id', async ({ params }) => {
    await simulateNetwork()
    const quote = quoteOut(String(params.id))
    return quote ? HttpResponse.json<CustomerQuote>(quote) : errorResponse(404, "We couldn't find this quote.")
  }),

  http.post('/api/storefront/quotes/:id/cart', async ({ params }) => {
    await simulateNetwork()
    const quote = quoteOut(String(params.id))
    if (quote?.status !== 'active') return errorResponse(409, 'This quote is no longer available. Please message us.')
    const lines: CartLine[] = quote.items.map((i) => ({
      id: i.id,
      itemId: '',
      name: i.name,
      path: `/quote/${quote.id}`,
      imageUrl: i.imageUrl,
      choices: i.options.map((o, n) => ({ field: `option-${n}`, name: o.label, values: [o.value], amount: 0 })),
      photos: [],
      unitPrice: i.total / i.quantity,
      quantity: i.quantity,
      availability: { leadTimeHours: 24, availableFrom: null, availableUntil: null, excludedWeekdays: [], closedDates: [] },
    }))
    const cart: Cart = { id: `quote-${quote.id}`, lines, count: lines.length, quote: { id: quote.id, eventDate: quote.eventDate, contact: { firstName: quote.firstName, lastName: 'Park', email: 'june@example.com', phone: '+16105550123' } } }
    // One cart per browser here, so it takes the shop cart's place.
    write('bakeryhouse.cart', cart)
    return HttpResponse.json({ cartId: cart.id }, { status: 201 })
  }),

  ...chatHandlers('orders'),
  ...chatHandlers('quotes'),

  // Signing in: no email goes out, the link comes back instead.
  http.post('/api/storefront/sign-in', async ({ request }) => {
    await simulateNetwork()
    const { email } = (await request.json()) as { email: string }
    if (!accountOf(email)) return errorResponse(404, "We couldn't find an account with that email for this store. Use the email on your order confirmation, or contact the bakery for help.")
    return HttpResponse.json({ link: `/my/sign-in#${encodeURIComponent(email)}` })
  }),

  http.post('/api/storefront/sign-in/complete', async ({ request }) => {
    await simulateNetwork()
    const { token } = (await request.json()) as { token: string }
    const customer = accountOf(decodeURIComponent(token))
    if (!customer) return errorResponse(400, 'This sign-in link has expired or was already used. Please ask for a new one.')
    write(ACCOUNT, customer)
    return HttpResponse.json({ customer })
  }),

  http.post('/api/storefront/sign-out', async () => {
    await simulateNetwork()
    localStorage.removeItem(ACCOUNT)
    return HttpResponse.json({ customer: null })
  }),

  http.get('/api/storefront/account', async () => {
    await simulateNetwork()
    return HttpResponse.json({ customer: read<Account | null>(ACCOUNT, null) })
  }),

  http.get('/api/storefront/my/orders', async ({ request }) => {
    await simulateNetwork()
    const customer = read<Account | null>(ACCOUNT, null)
    if (!customer) return errorResponse(401, 'Please sign in to see your orders.')
    const completed = new URL(request.url).searchParams.get('tab') === 'completed'
    const orders = savedOrders()
      .filter((o) => o.customer.email.toLowerCase() === customer.email)
      .map(orderOut)
      .filter((o) => (o.status === 'completed') === completed)
      .sort((a, b) => (completed ? -1 : 1) * a.fulfillment.date.localeCompare(b.fulfillment.date))
    return HttpResponse.json<MyOrdersResponse>({ customer, orders })
  }),
]
