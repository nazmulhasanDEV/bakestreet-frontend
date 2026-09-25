import { http, HttpResponse } from 'msw'
import { getDb, save } from '@/mocks/db'
import { STORE_POLICY, STORES } from '@/mocks/data/orders'
import { errorResponse, isEmptyDataForced, simulateNetwork } from '@/mocks/utils'
import {
  ORDER_INSTRUCTIONS_MAX_LENGTH,
  PROGRESS_STEPS,
  type OrderDetailResponse,
  type OrderEvent,
  type OrderEventKind,
  type MessagingSettings,
  type SendReceiptRequest,
  type SendReceiptResponse,
  type StorePolicy,
  type UpdateOrderRequest,
  type ListOrdersResponse,
  type MarkOrderPrintedRequest,
  type Order,
  type OrderFilterOptions,
  type OrderResponse,
  type PrintingSettings,
  type UpcomingDaysResponse,
  type UpdateOrderProgressRequest,
} from '@/types/orders'

const DEFAULT_LIMIT = 20
const MAX_RANGE_DAYS = 366
const DAY_MS = 86_400_000

/** Local calendar day, YYYY-MM-DD. */
export function dayKey(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function startOfDay(offsetDays = 0): Date {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + offsetDays)
}

function parseDay(value: string | null): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const [y, m, d] = value.split('-').map(Number) as [number, number, number]
  const date = new Date(y, m - 1, d)
  return dayKey(date) === value ? date : null
}

export function allOrders(): Order[] {
  return isEmptyDataForced() ? [] : getDb().orders
}

function listParam(url: URL, name: string): string[] {
  return (url.searchParams.get(name) ?? '').split(',').filter(Boolean)
}

/** Type / fulfillment / store / status chips. Empty = no filter. */
function matchesFilters(order: Order, url: URL, withStatus: boolean): boolean {
  const type = listParam(url, 'type')
  const fulfillment = listParam(url, 'fulfillment')
  const store = listParam(url, 'store')
  const status = withStatus ? listParam(url, 'status') : []
  return (
    (type.length === 0 || type.includes(order.type)) &&
    (fulfillment.length === 0 || fulfillment.includes(order.fulfillment)) &&
    (store.length === 0 || store.includes(order.store.id)) &&
    (status.length === 0 || status.includes(order.status))
  )
}

const byDueAsc = (a: Order, b: Order) => a.dueStart.localeCompare(b.dueStart)
const byDueDesc = (a: Order, b: Order) => b.dueStart.localeCompare(a.dueStart)
const byCreatedDesc = (a: Order, b: Order) => b.createdAt.localeCompare(a.createdAt)

function findOrder(id: unknown): Order | undefined {
  return allOrders().find((o) => o.id === id)
}

const notFound = () => errorResponse(404, 'This order no longer exists.')

const money = (cents: number) => `$${(cents / 100).toFixed(2)}`

/** Records something a staff member did to an order, for its History. */
function recordEvent(order: Order, kind: OrderEventKind, description: string) {
  const db = getDb()
  const events = (db.orderEvents[order.id] ??= [])
  events.push({ id: `evt_${crypto.randomUUID()}`, kind, description, at: new Date().toISOString(), actor: db.user.name })
}

/** Seed facts (placed, paid, edited, printed) plus everything recorded since. Newest first. */
function orderHistory(order: Order): OrderEvent[] {
  const recorded = getDb().orderEvents[order.id] ?? []
  const derived: OrderEvent[] = [
    {
      id: `${order.id}_placed`,
      kind: 'placed',
      description: `Order placed ${order.channel === 'online' ? 'online' : order.channel === 'in_store' ? 'in store' : 'by a commercial account'}`,
      at: order.createdAt,
      actor: order.channel === 'online' ? 'Customer' : 'Staff',
    },
    ...order.payments.map(
      (p): OrderEvent => ({
        id: `${p.id}_event`,
        kind: 'payment',
        description: `${money(p.amount)} paid by ${p.method === 'other' ? 'check / invoice' : p.method}`,
        at: p.paidAt,
        actor: 'System',
      }),
    ),
  ]
  if (order.updatedAt > order.createdAt) {
    derived.push({ id: `${order.id}_updated`, kind: 'updated', description: 'Order details updated', at: order.updatedAt, actor: 'Staff' })
  }
  // A print from before the demo started (recorded prints carry their own event).
  if (order.lastPrintedAt && !recorded.some((e) => e.kind === 'printed')) {
    derived.push({ id: `${order.id}_printed`, kind: 'printed', description: 'Order printed', at: order.lastPrintedAt, actor: 'Staff' })
  }
  return [...derived, ...recorded].sort((a, b) => b.at.localeCompare(a.at))
}

export const orderHandlers = [
  http.get('/api/orders/filters', async () => {
    const failure = await simulateNetwork()
    if (failure) return failure
    return HttpResponse.json<OrderFilterOptions>({
      types: [
        { value: 'custom', label: 'Custom' },
        { value: 'standard', label: 'Standard' },
      ],
      fulfillments: [{ value: 'pickup', label: 'Pickup' }],
      stores: STORES.map((s) => ({ value: s.id, label: s.name })),
      statuses: [{ value: 'confirmed', label: 'Confirmed' }],
    })
  }),

  http.get('/api/orders/upcoming-days', async ({ request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure

    const url = new URL(request.url)
    const today = dayKey(new Date())
    // Whole days: today's card counts all of today's pickups, like the list under it.
    const upcoming = allOrders().filter(
      (o) => o.status === 'confirmed' && dayKey(o.dueStart) >= today && matchesFilters(o, url, false),
    )
    // From today through the last day that has an upcoming order.
    const last = upcoming.map((o) => o.dueStart).sort().at(-1)
    const days: UpcomingDaysResponse['days'] = []
    if (last) {
      const lastKey = dayKey(last)
      for (let i = 0; i < 60; i++) {
        const key = dayKey(startOfDay(i))
        const onDay = upcoming.filter((o) => dayKey(o.dueStart) === key)
        days.push({ date: key, count: onDay.length, total: onDay.reduce((s, o) => s + o.total, 0) })
        if (key === lastKey) break
      }
    }
    return HttpResponse.json<UpcomingDaysResponse>({ days })
  }),

  http.get('/api/orders', async ({ request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure

    const url = new URL(request.url)
    const view = url.searchParams.get('view') ?? 'recent'
    const limit = Number(url.searchParams.get('limit') ?? DEFAULT_LIMIT)
    const offset = Number(url.searchParams.get('cursor') ?? 0)
    if (!Number.isInteger(limit) || limit < 1 || limit > 50 || !Number.isInteger(offset) || offset < 0) {
      return errorResponse(400, 'Invalid "limit" or "cursor".')
    }

    const orders = allOrders()
    const now = Date.now()
    let matching: Order[]

    if (view === 'recent') {
      const range = url.searchParams.get('range') ?? 'today'
      const daysBack = { today: 0, '1d': 1, '2d': 2, '3d': 3 }[range]
      if (daysBack === undefined) return errorResponse(400, '"range" must be today, 1d, 2d or 3d.')
      const since = startOfDay(-daysBack).toISOString()
      matching = orders.filter((o) => o.createdAt >= since && matchesFilters(o, url, true)).sort(byCreatedDesc)
    } else if (view === 'upcoming') {
      const date = parseDay(url.searchParams.get('date') ?? dayKey(new Date()))
      if (!date) return errorResponse(400, '"date" must be a valid YYYY-MM-DD date.')
      const key = dayKey(date)
      matching = orders
        .filter((o) => o.status === 'confirmed' && dayKey(o.dueStart) === key && matchesFilters(o, url, false))
        .sort(byDueAsc)
    } else if (view === 'canceled') {
      matching = orders.filter((o) => o.status === 'canceled' && matchesFilters(o, url, false)).sort(byDueDesc)
    } else if (view === 'range') {
      const from = parseDay(url.searchParams.get('from'))
      const to = parseDay(url.searchParams.get('to'))
      const fieldErrors: Record<string, string> = {}
      if (!from) fieldErrors.from = 'Enter a valid from date.'
      if (!to) fieldErrors.to = 'Enter a valid to date.'
      if (from && to && from > to) fieldErrors.to = 'To date must be on or after the from date.'
      if (from && to && (to.getTime() - from.getTime()) / DAY_MS > MAX_RANGE_DAYS) {
        fieldErrors.to = 'Choose a range of one year or less.'
      }
      if (Object.keys(fieldErrors).length > 0) {
        return errorResponse(400, Object.values(fieldErrors)[0]!, fieldErrors)
      }
      const fromKey = dayKey(from!)
      const toKey = dayKey(to!)
      matching = orders
        .filter((o) => {
          const key = dayKey(o.dueStart)
          return key >= fromKey && key <= toKey && matchesFilters(o, url, true)
        })
        .sort(byDueAsc)
    } else {
      return errorResponse(400, '"view" must be recent, upcoming, canceled or range.')
    }

    const next = offset + limit
    return HttpResponse.json<ListOrdersResponse>({
      items: matching.slice(offset, next),
      total: matching.length,
      nextCursor: next < matching.length ? String(next) : null,
      futureCount: orders.filter((o) => o.status === 'confirmed' && new Date(o.dueEnd).getTime() >= now).length,
    })
  }),

  http.put('/api/orders/:id/progress', async ({ params, request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure

    const order = findOrder(params.id)
    if (!order) return notFound()
    if (order.status === 'canceled') return errorResponse(409, "Canceled orders can't be updated.")
    let input: UpdateOrderProgressRequest
    try {
      input = (await request.json()) as UpdateOrderProgressRequest
    } catch {
      return errorResponse(400, 'Request body must be JSON.')
    }
    const steps = input.completedSteps
    if (!Number.isInteger(steps) || steps < 0 || steps > PROGRESS_STEPS.length) {
      return errorResponse(400, `"completedSteps" must be a whole number from 0 to ${PROGRESS_STEPS.length}.`)
    }
    // Progress isn't an edit to the order's contents, so updatedAt (and the print check) stay put.
    const previous = order.completedSteps
    order.completedSteps = steps
    if (steps > previous) recordEvent(order, 'progress', `Marked ${PROGRESS_STEPS[steps - 1]} complete`)
    else if (steps < previous) recordEvent(order, 'progress', `Marked ${PROGRESS_STEPS[steps]} not done`)
    save()
    return HttpResponse.json<OrderResponse>({ order })
  }),

  http.post('/api/orders/:id/printed', async ({ params, request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure

    const order = findOrder(params.id)
    if (!order) return notFound()
    let input: MarkOrderPrintedRequest
    try {
      input = (await request.json()) as MarkOrderPrintedRequest
    } catch {
      return errorResponse(400, 'Request body must be JSON.')
    }
    if (input.layout !== 'compact' && input.layout !== 'expanded') {
      return errorResponse(400, '"layout" must be compact or expanded.')
    }
    order.lastPrintedAt = new Date().toISOString()
    recordEvent(order, 'printed', `Printed (${input.layout === 'compact' ? 'Compact' : 'Expanded'} layout)`)
    save()
    return HttpResponse.json<OrderResponse>({ order })
  }),

  // After the fixed /api/orders/* paths above, so "filters" isn't read as an id.
  http.get('/api/orders/:id', async ({ params }) => {
    const failure = await simulateNetwork()
    if (failure) return failure
    const order = findOrder(params.id)
    if (!order) return notFound()
    return HttpResponse.json<OrderDetailResponse>({ order, history: orderHistory(order) })
  }),

  http.patch('/api/orders/:id', async ({ params, request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure

    const order = findOrder(params.id)
    if (!order) return notFound()
    let input: UpdateOrderRequest
    try {
      input = (await request.json()) as UpdateOrderRequest
    } catch {
      return errorResponse(400, 'Request body must be JSON.')
    }
    if (input.instructions !== null && typeof input.instructions !== 'string') {
      return errorResponse(400, '"instructions" must be text or null.', { instructions: 'Must be text.' })
    }
    const instructions = input.instructions?.trim() || null
    if (instructions && instructions.length > ORDER_INSTRUCTIONS_MAX_LENGTH) {
      const message = `Instructions can be at most ${ORDER_INSTRUCTIONS_MAX_LENGTH} characters.`
      return errorResponse(400, message, { instructions: message })
    }
    if (instructions !== order.instructions) {
      order.instructions = instructions
      recordEvent(order, 'instructions', instructions ? 'Updated production instructions' : 'Removed production instructions')
      save()
    }
    return HttpResponse.json<OrderResponse>({ order })
  }),

  http.post('/api/orders/:id/cancel', async ({ params }) => {
    const failure = await simulateNetwork()
    if (failure) return failure

    const order = findOrder(params.id)
    if (!order) return notFound()
    if (order.status === 'canceled') return errorResponse(409, 'This order is already canceled.')
    order.status = 'canceled'
    order.canceledAt = new Date().toISOString()
    order.completedSteps = 0
    recordEvent(order, 'canceled', 'Order canceled')
    save()
    return HttpResponse.json<OrderResponse>({ order })
  }),

  http.post('/api/orders/:id/receipt', async ({ params, request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure

    const order = findOrder(params.id)
    if (!order) return notFound()
    let input: SendReceiptRequest
    try {
      input = (await request.json()) as SendReceiptRequest
    } catch {
      return errorResponse(400, 'Request body must be JSON.')
    }
    if (input.channel !== 'email' && input.channel !== 'text') {
      return errorResponse(400, '"channel" must be email or text.')
    }
    if (input.channel === 'text' && !getDb().messaging.smsConfigured) {
      return errorResponse(409, 'Text receipts need a messaging number. Set one up in Settings.')
    }
    const sentTo = input.channel === 'email' ? order.customer.email : order.customer.phone
    recordEvent(order, 'receipt', `Receipt ${input.channel === 'email' ? 'emailed' : 'texted'} to ${sentTo}`)
    save()
    return HttpResponse.json<SendReceiptResponse>({ sentTo }, { status: 202 })
  }),

  http.get('/api/settings/messaging', async () => {
    const failure = await simulateNetwork()
    if (failure) return failure
    return HttpResponse.json<MessagingSettings>(getDb().messaging)
  }),

  http.get('/api/settings/store-policy', async () => {
    const failure = await simulateNetwork()
    if (failure) return failure
    return HttpResponse.json<StorePolicy>(STORE_POLICY)
  }),

  http.get('/api/settings/printing', async () => {
    const failure = await simulateNetwork()
    if (failure) return failure
    return HttpResponse.json<PrintingSettings>(getDb().printing)
  }),
]
