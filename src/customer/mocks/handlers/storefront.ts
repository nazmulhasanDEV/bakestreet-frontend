import { http, HttpResponse } from 'msw'
import { cartAvailableOn, cartTotal, contactProblems, DEPOSIT_RATE, depositAllowed, earliestDay, phoneE164, timeSlots } from '@/customer/lib/checkout'
import { priceLine } from '@/customer/lib/item'
import { dayKey } from '@/customer/lib/shop'
import { HOME } from '@/customer/mocks/data/home'
import ITEMS from '@/customer/mocks/data/items.json'
import SHOP from '@/customer/mocks/data/shop.json'
import { errorResponse, simulateNetwork } from '@/customer/mocks/utils'
import type { AddToCartRequest, Availability, Cart, CartLine, CheckoutRequest, CheckoutResponse, ItemDetail, ShopResponse, StorefrontHome } from '@/customer/types/storefront'

type StoredItem = Omit<ItemDetail, 'category'> & { categoryNames: string[] }
const items = ITEMS as unknown as Record<string, StoredItem>
const shop = SHOP as ShopResponse

/** The breadcrumb's category: the one in the item's address (/shop/breakfast/…), named as the bakery wrote it. */
function categoryOf(item: StoredItem) {
  const slug = item.path.split('/')[2] ?? ''
  const known = shop.categories.find((c) => c.slug === slug)
  const named = item.categoryNames.find((n) => n.trim().toLowerCase().replace(/ /g, '-') === slug)
  const name = named?.trim() ?? known?.name ?? slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
  return { slug, name }
}

function detail(id: string): ItemDetail | null {
  const item = items[id]
  if (!item) return null
  const { categoryNames: _names, ...rest } = item
  return { ...rest, category: categoryOf(item) }
}

// The cart lives in this browser until the backend has carts.
const CART_KEY = 'bakeryhouse.cart'
const EMPTY: Cart = { id: '', lines: [], count: 0 }

const NO_RULES: Availability = { leadTimeHours: 24, availableFrom: null, availableUntil: null, excludedWeekdays: [], closedDates: [] }

/** An item's date rules, as the shop has them now. */
function rulesOf(itemId: string): Availability {
  const i = shop.items.find((x) => x.id === itemId)
  return i ? { leadTimeHours: i.leadTimeHours, availableFrom: i.availableFrom, availableUntil: i.availableUntil, excludedWeekdays: i.excludedWeekdays, closedDates: i.closedDates } : NO_RULES
}

function loadCart(): Cart {
  try {
    const raw = localStorage.getItem(CART_KEY)
    const cart = raw ? (JSON.parse(raw) as Cart) : EMPTY
    // Each line carries its item's current date rules.
    return { ...cart, lines: cart.lines.map((l) => ({ ...l, availability: rulesOf(l.itemId) })) }
  } catch {
    return EMPTY
  }
}

const withCount = (cart: Cart): Cart => ({ ...cart, count: cart.lines.reduce((n, l) => n + l.quantity, 0) })

const ORDERS_KEY = 'bakeryhouse.orders'
function saveOrder(order: object): boolean {
  try {
    const all = JSON.parse(localStorage.getItem(ORDERS_KEY) || '[]') as object[]
    localStorage.setItem(ORDERS_KEY, JSON.stringify([...all, order]))
    return true
  } catch {
    return false
  }
}

/** The cart at /cart/{id}, or a 404 response. */
function cartById(id: string): Cart | Response {
  const cart = loadCart()
  return cart.id && cart.id === id ? cart : errorResponse(404, 'This cart is no longer available.')
}

function saveCart(cart: Cart): boolean {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(cart))
    return true
  } catch {
    return false
  }
}

const newId = () => Math.random().toString(36).slice(2, 12) + Date.now().toString(36).slice(-6)

export const storefrontHandlers = [
  http.get('/api/storefront/home', async () => {
    await simulateNetwork()
    return HttpResponse.json<StorefrontHome>(HOME)
  }),

  // The shop as on thebakeryhouse.net (src/mocks/data/shop.json, taken from the live site).
  http.get('/api/storefront/shop', async () => {
    await simulateNetwork()
    return HttpResponse.json<ShopResponse>(shop)
  }),

  http.get('/api/storefront/items/:id', async ({ params }) => {
    await simulateNetwork()
    const item = detail(String(params.id))
    if (!item) return errorResponse(404, 'This item is no longer available.')
    return HttpResponse.json<ItemDetail>(item)
  }),

  http.get('/api/storefront/cart', async () => {
    await simulateNetwork()
    return HttpResponse.json<Cart>(loadCart())
  }),

  // Add to Cart: the picks are checked and priced here (the page's total is only a preview).
  // A different date was picked: the site forgets the cart and the next item starts a new one.
  http.delete('/api/storefront/cart', async () => {
    await simulateNetwork()
    saveCart(EMPTY)
    return HttpResponse.json<Cart>(EMPTY)
  }),

  http.post('/api/storefront/cart/lines', async ({ request }) => {
    await simulateNetwork()
    let body: AddToCartRequest
    try {
      body = (await request.json()) as AddToCartRequest
    } catch {
      return errorResponse(400, 'Request body must be JSON.')
    }
    const item = detail(String(body?.itemId ?? ''))
    if (!item) return errorResponse(404, 'This item is no longer available.')
    const quantity = Number(body.quantity)
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) return errorResponse(400, 'Enter a quantity from 1 to 99.')
    const photos = Array.isArray(body.photos) ? body.photos : []
    if (photos.some((p) => typeof p !== 'string' || !/^data:image\/(jpeg|png);base64,/.test(p))) return errorResponse(415, 'Use a JPEG or PNG photo.')
    const priced = priceLine(item, { selections: body.selections ?? {}, layered: body.layered ?? null, photos })
    const [field, message] = Object.entries(priced.problems)[0] ?? []
    if (field) return HttpResponse.json({ message, fieldErrors: priced.problems }, { status: 400 })

    const cart = loadCart()
    const line: CartLine = {
      id: newId(),
      itemId: item.id,
      name: item.name,
      path: item.path,
      imageUrl: item.images[0] ?? null,
      choices: priced.choices,
      photos,
      unitPrice: priced.unitPrice,
      quantity,
      availability: rulesOf(item.id),
    }
    const next: Cart = { id: cart.id || newId(), lines: [...cart.lines, line], count: cart.count + quantity }
    if (!saveCart(next)) return errorResponse(507, 'Your browser storage is full. Remove a photo or an item and try again.')
    return HttpResponse.json<Cart>(next, { status: 201 })
  }),

  // ── Checkout (/cart/{id}) ──
  http.get('/api/storefront/carts/:id', async ({ params }) => {
    await simulateNetwork()
    const cart = cartById(String(params.id))
    return cart instanceof Response ? cart : HttpResponse.json<Cart>(cart)
  }),

  http.patch('/api/storefront/carts/:id/lines/:lineId', async ({ params, request }) => {
    await simulateNetwork()
    const cart = cartById(String(params.id))
    if (cart instanceof Response) return cart
    const { quantity } = ((await request.json().catch(() => ({}))) ?? {}) as { quantity?: unknown }
    if (!Number.isInteger(quantity) || (quantity as number) < 1 || (quantity as number) > 99) return errorResponse(400, 'Enter a quantity from 1 to 99.')
    if (!cart.lines.some((l) => l.id === params.lineId)) return errorResponse(404, 'That item is no longer in your cart.')
    const next = withCount({ ...cart, lines: cart.lines.map((l) => (l.id === params.lineId ? { ...l, quantity: quantity as number } : l)) })
    if (!saveCart(next)) return errorResponse(507, 'Your browser storage is full.')
    return HttpResponse.json<Cart>(next)
  }),

  http.delete('/api/storefront/carts/:id/lines/:lineId', async ({ params }) => {
    await simulateNetwork()
    const cart = cartById(String(params.id))
    if (cart instanceof Response) return cart
    const next = withCount({ ...cart, lines: cart.lines.filter((l) => l.id !== params.lineId) })
    if (!saveCart(next)) return errorResponse(507, 'Your browser storage is full.')
    return HttpResponse.json<Cart>(next)
  }),

  // After a bank's extra check the card company sends the customer to /payment-status. No real Stripe in the mock:
  // a secret starting "pi_fail" is a declined card, anything else went through.
  http.get('/api/storefront/payment-intents/:secret', async ({ params }) => {
    await simulateNetwork()
    return HttpResponse.json({ status: String(params.secret).startsWith('pi_fail') ? 'requires_payment_method' : 'succeeded' })
  }),

  http.get('/api/storefront/payment-status', async ({ request }) => {
    await simulateNetwork()
    const orderId = new URL(request.url).searchParams.get('orderId') ?? ''
    const orders = JSON.parse(localStorage.getItem(ORDERS_KEY) || '[]') as { id: string }[]
    return HttpResponse.json({ orderId: orders.some((o) => o.id === orderId) ? orderId : null })
  }),

  // PAY: everything is checked again here; the card itself would go to the payment provider (Stripe on the site).
  http.post('/api/storefront/checkout', async ({ request }) => {
    await simulateNetwork()
    const body = ((await request.json().catch(() => null)) ?? {}) as Partial<CheckoutRequest>
    const cart = cartById(String(body.cartId ?? ''))
    if (cart instanceof Response) return cart
    if (!cart.lines.length) return errorResponse(400, 'Your cart is empty.')
    if (body.fulfillment !== 'pickup') return errorResponse(400, 'Delivery is not available.')
    const store = HOME.locations.find((l) => l.id === body.storeId)
    if (!store) return errorResponse(400, 'Choose a store.')
    const now = new Date()
    const problems = contactProblems({ date: body.date ?? null, time: body.time ?? '', firstName: body.firstName ?? '', lastName: body.lastName ?? '', phone: body.phone ?? '', email: body.email ?? '' })
    if (problems.length) return errorResponse(400, problems.join(' '))
    if (body.date! < earliestDay(cart.lines, now) || !cartAvailableOn(cart.lines, body.date!, now)) return errorResponse(400, 'Something in your cart can’t be ready on that date. Please pick another.')
    if (!timeSlots(store, body.date!).some((s) => s.value === body.time)) return errorResponse(400, 'Please pick a time when the store is open.')
    if (body.payment === 'deposit' && !depositAllowed(body.date!, dayKey(now))) return errorResponse(400, 'A deposit is only for orders due in more than 7 days.')
    if (!/^\d{4}$/.test(body.card?.last4 ?? '')) return errorResponse(402, 'Your card could not be charged. Please check the card details.')
    const total = cartTotal(cart.lines)
    const paid = body.payment === 'deposit' ? Math.round(total * DEPOSIT_RATE) : total
    const orderId = newId()
    const order = { id: orderId, createdAt: now.toISOString(), storeId: store.id, date: body.date, time: body.time, customer: { firstName: body.firstName!.trim(), lastName: body.lastName!.trim(), email: body.email!.trim(), phone: phoneE164(body.phone!) }, lines: cart.lines, total, paid, card: body.card }
    if (!saveOrder(order)) return errorResponse(507, 'Your browser storage is full.')
    saveCart(EMPTY)
    return HttpResponse.json<CheckoutResponse>({ orderId, paid, total }, { status: 201 })
  }),
]
