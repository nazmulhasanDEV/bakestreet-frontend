import { http, HttpResponse } from 'msw'
import { cardFee } from '@/mocks/cardFee'
import { getDb, save } from '@/mocks/db'
import { STATIONS, STORE_POLICY, STORES } from '@/mocks/data/orders'
import { errorResponse, isEmptyDataForced, simulateNetwork } from '@/mocks/utils'
import {
  ORDER_INSTRUCTIONS_MAX_LENGTH,
  PROGRESS_STEPS,
  REFUND_REASONS,
  refundableAmount,
  type OrderDetailResponse,
  type OrderEvent,
  type OrderEventKind,
  ORDER_MESSAGE_ATTACHMENT_MAX_BYTES,
  ORDER_MESSAGE_ATTACHMENT_TYPES,
  ORDER_MESSAGE_MAX_LENGTH,
  DELIVERY_FEE_MAX,
  DELIVERY_PROVIDERS,
  PICKUP_HOURS,
  type DeliveryDetails,
  type StoresResponse,
  type UpdateFulfillmentRequest,
  type MessagingSettings,
  type PaymentSettings,
  type OrderMessage,
  type OrderMessagesResponse,
  type SendOrderMessageRequest,
  type SendOrderMessageResponse,
  type SendReceiptRequest,
  type SendReceiptResponse,
  type StorePolicy,
  type UpdateOrderRequest,
  type ListOrdersResponse,
  type MarkOrderPrintedRequest,
  type Order,
  type OrderFilterOptions,
  type OrderResponse,
  type RefundOrderRequest,
  type OrderTransfer,
  type OrderTransfersResponse,
  type PrintingSettings,
  type UpcomingDay,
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

export function parseDay(value: string | null): Date | null {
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
/** A chat message from the request body, checked (text and/or one small image or PDF); or the error to send. */
export async function readChatMessage(request: Request): Promise<{ body: string; attachment: SendOrderMessageRequest['attachment'] } | Response> {
  let input: SendOrderMessageRequest
  try {
    input = (await request.json()) as SendOrderMessageRequest
  } catch {
    return errorResponse(400, 'Request body must be JSON.')
  }
  const body = typeof input.body === 'string' ? input.body.trim() : ''
  const attachment = input.attachment ?? null
  if (!body && !attachment) return errorResponse(400, 'Type a message or attach a file.', { body: 'Type a message or attach a file.' })
  if (body.length > ORDER_MESSAGE_MAX_LENGTH) {
    return errorResponse(400, `Messages can be at most ${ORDER_MESSAGE_MAX_LENGTH} characters.`)
  }
  if (attachment) {
    if (!(ORDER_MESSAGE_ATTACHMENT_TYPES as readonly string[]).includes(attachment.type) || !attachment.url?.startsWith('data:')) {
      return errorResponse(415, 'Only images (PNG, JPG, GIF, WebP) and PDF files can be attached.')
    }
    if (attachment.size > ORDER_MESSAGE_ATTACHMENT_MAX_BYTES) return errorResponse(413, 'Files must be 1 MB or smaller.')
  }
  return { body, attachment }
}

export function recordEvent(order: Order, kind: OrderEventKind, description: string) {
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
  // Likewise a refund from before the demo started.
  for (const r of recorded.some((e) => e.kind === 'refund') ? [] : (order.refunds ?? [])) {
    derived.push({ id: `${r.id}_event`, kind: 'refund', description: `Refunded ${money(r.amount)}`, at: r.refundedAt, actor: r.refundedBy })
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
      fulfillments: [
        { value: 'pickup', label: 'Pickup' },
        { value: 'delivery', label: 'Delivery' },
      ],
      stores: STORES.map((s) => ({ value: s.id, label: s.name })),
      statuses: [{ value: 'confirmed', label: 'Confirmed' }],
      stations: STATIONS.map((s) => ({ value: s.id, label: s.name })),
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

  // Date Range tab: each day in the range that has orders, with its count and total (same orders as the list).
  http.get('/api/orders/range-days', async ({ request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure

    const url = new URL(request.url)
    const from = parseDay(url.searchParams.get('from'))
    const to = parseDay(url.searchParams.get('to'))
    if (!from || !to || from > to) return errorResponse(400, 'Enter a valid date range.')
    if ((to.getTime() - from.getTime()) / DAY_MS > MAX_RANGE_DAYS) return errorResponse(400, 'Choose a range of one year or less.')
    const fromKey = dayKey(from)
    const toKey = dayKey(to)
    const byDay = new Map<string, UpcomingDay>()
    for (const o of allOrders()) {
      const key = dayKey(o.dueStart)
      if (key < fromKey || key > toKey || !matchesFilters(o, url, true)) continue
      const day = byDay.get(key) ?? { date: key, count: 0, total: 0 }
      day.count++
      day.total += o.total
      byDay.set(key, day)
    }
    return HttpResponse.json<UpcomingDaysResponse>({ days: [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date)) })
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
  http.get('/api/orders/:id/transfers', async ({ params }) => {
    const failure = await simulateNetwork()
    if (failure) return failure
    const order = findOrder(params.id)
    if (!order) return notFound()
    const transfers: OrderTransfer[] = order.payments
      .filter((p) => p.method === 'card')
      .map((p) => {
        // The transfer starts a few minutes after the charge.
        const fee = cardFee(p.amount)
        return {
          paymentId: p.id,
          label: order.channel === 'online' ? 'Online Payment' : 'Terminal Payment',
          amount: p.amount,
          fee,
          net: p.amount - fee,
          initiatedAt: new Date(new Date(p.paidAt).getTime() + 9 * 60_000).toISOString(),
        }
      })
    return HttpResponse.json<OrderTransfersResponse>({ transfers })
  }),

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

  http.put('/api/orders/:id/fulfillment', async ({ params, request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure

    const order = findOrder(params.id)
    if (!order) return notFound()
    if (order.status === 'canceled') return errorResponse(409, "Canceled orders can't be edited.")
    if (order.fulfillment === 'to-go') return errorResponse(409, "Togo orders can't be edited.")
    let input: UpdateFulfillmentRequest
    try {
      input = (await request.json()) as UpdateFulfillmentRequest
    } catch {
      return errorResponse(400, 'Request body must be JSON.')
    }

    const fieldErrors: Record<string, string> = {}
    if (input.type !== 'pickup' && input.type !== 'delivery') fieldErrors.type = 'Choose pickup or delivery.'
    const day = parseDay(input.date ?? null)
    if (!day) fieldErrors.date = 'Enter a valid date.'
    else if (dayKey(day) < dayKey(new Date())) fieldErrors.date = 'Pick today or a later date.'
    const { startHour, endHour } = input
    if (!Number.isInteger(startHour) || startHour < PICKUP_HOURS.open || startHour > PICKUP_HOURS.close - 1) {
      fieldErrors.startHour = 'Pick a start time during store hours.'
    }
    if (!Number.isInteger(endHour) || endHour > PICKUP_HOURS.close) fieldErrors.endHour = 'Pick an end time during store hours.'
    else if (Number.isInteger(startHour) && endHour <= startHour) fieldErrors.endHour = 'End time must be after the start time.'
    const store = STORES.find((s) => s.id === input.storeId)
    if (!store) fieldErrors.storeId = 'Pick a pickup location.'

    let delivery: DeliveryDetails | null = null
    if (input.type === 'delivery') {
      const d = input.delivery
      const address = typeof d?.address === 'string' ? d.address.trim() : ''
      const unit = typeof d?.unit === 'string' ? d.unit.trim() || null : null
      const instructions = typeof d?.instructions === 'string' ? d.instructions.trim() || null : null
      if (address.length < 5) fieldErrors.address = 'Enter the delivery address.'
      else if (address.length > 200) fieldErrors.address = 'Address can be at most 200 characters.'
      if (unit && unit.length > 50) fieldErrors.unit = 'Apt, suite or unit can be at most 50 characters.'
      if (instructions && instructions.length > 300) fieldErrors.instructions = 'Instructions can be at most 300 characters.'
      if (!DELIVERY_PROVIDERS.some((p) => p.value === d?.provider)) fieldErrors.provider = 'Pick a delivery provider.'
      if (!Number.isInteger(d?.fee) || d!.fee < 0 || d!.fee > DELIVERY_FEE_MAX) {
        fieldErrors.fee = `Enter an amount from $0 to $${DELIVERY_FEE_MAX / 100}.`
      }
      delivery = { address, unit, instructions, provider: d?.provider ?? 'in_house', fee: d?.fee ?? 0 }
    }
    if (Object.keys(fieldErrors).length > 0) return errorResponse(400, Object.values(fieldErrors)[0]!, fieldErrors)

    const dueStart = new Date(day!.getFullYear(), day!.getMonth(), day!.getDate(), startHour).toISOString()
    const dueEnd = new Date(day!.getFullYear(), day!.getMonth(), day!.getDate(), endHour).toISOString()
    const changed =
      input.type !== order.fulfillment ||
      dueStart !== order.dueStart ||
      dueEnd !== order.dueEnd ||
      store!.id !== order.store.id ||
      JSON.stringify(delivery) !== JSON.stringify(order.delivery)

    if (changed) {
      const hour = (iso: string) => {
        const h = new Date(iso).getHours()
        return h === 12 ? 'noon' : `${h % 12 || 12}${h < 12 ? 'am' : 'pm'}`
      }
      const describe = (o: Pick<Order, 'fulfillment' | 'dueStart' | 'dueEnd' | 'store' | 'delivery'>) => {
        const when = `${new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).format(new Date(o.dueStart))} ${hour(o.dueStart)}–${hour(o.dueEnd)}`
        return o.fulfillment === 'delivery' ? `delivery ${when} to ${o.delivery?.address}` : `pickup ${when} at ${o.store.name}`
      }
      const before = describe(order)
      const subtotal = order.items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0)
      order.fulfillment = input.type
      order.delivery = delivery
      order.dueStart = dueStart
      order.dueEnd = dueEnd
      order.store = store!
      order.total = subtotal - (order.discount ?? 0) + order.tax + (delivery?.fee ?? 0)
      // A real edit: the kitchen copy is now out of date.
      order.updatedAt = new Date().toISOString()
      recordEvent(order, 'fulfillment', `Changed to ${describe(order)} (was ${before})`)
      save()
    }
    return HttpResponse.json<OrderResponse>({ order })
  }),

  http.get('/api/stores', async () => {
    const failure = await simulateNetwork()
    if (failure) return failure
    return HttpResponse.json<StoresResponse>({ stores: STORES })
  }),

  http.post('/api/orders/:id/refunds', async ({ params, request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure

    const order = findOrder(params.id)
    if (!order) return notFound()
    if (order.status === 'canceled' || order.completedSteps < PROGRESS_STEPS.length) return errorResponse(409, 'Only completed orders can be refunded.')
    let input: RefundOrderRequest
    try {
      input = (await request.json()) as RefundOrderRequest
    } catch {
      return errorResponse(400, 'Request body must be JSON.')
    }
    const left = refundableAmount(order)
    const reason = REFUND_REASONS.find((r) => r.value === input?.reason)
    if (left <= 0) return errorResponse(409, 'This order has already been fully refunded.')
    if (!Number.isInteger(input.amount) || input.amount < 1) return errorResponse(400, 'Enter an amount to refund.', { amount: 'Enter an amount to refund.' })
    if (input.amount > left) {
      const message = `You can refund up to ${(left / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })}.`
      return errorResponse(400, message, { amount: message })
    }
    if (!reason) return errorResponse(400, 'Choose a refund reason.', { reason: 'Choose a refund reason.' })
    if (typeof input.note !== 'string' || input.note.length > 500) return errorResponse(400, 'Keep the note under 500 characters.', { note: 'Keep the note under 500 characters.' })

    const now = new Date().toISOString()
    order.refunds = [
      ...(order.refunds ?? []),
      { id: `ref_${crypto.randomUUID()}`, amount: input.amount, reason: reason.value, note: input.note.trim(), refundedAt: now, refundedBy: getDb().user.name },
    ]
    order.updatedAt = now
    recordEvent(order, 'refund', `Refunded ${(input.amount / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })} (${reason.label})`)
    save()
    return HttpResponse.json<OrderResponse>({ order }, { status: 201 })
  }),

  http.post('/api/orders/:id/cancel', async ({ params }) => {
    const failure = await simulateNetwork()
    if (failure) return failure

    const order = findOrder(params.id)
    if (!order) return notFound()
    if (order.status === 'canceled') return errorResponse(409, 'This order is already canceled.')
    if (order.completedSteps >= PROGRESS_STEPS.length) return errorResponse(409, "This order is completed and can't be canceled. Refund it instead.")
    order.status = 'canceled'
    order.canceledAt = new Date().toISOString()
    order.completedSteps = 0
    recordEvent(order, 'canceled', 'Order canceled')
    save()
    return HttpResponse.json<OrderResponse>({ order })
  }),

  http.get('/api/orders/:id/messages', async ({ params }) => {
    const failure = await simulateNetwork()
    if (failure) return failure
    const order = findOrder(params.id)
    if (!order) return notFound()
    return HttpResponse.json<OrderMessagesResponse>({ messages: getDb().orderMessages[order.id] ?? [] })
  }),

  http.post('/api/orders/:id/messages', async ({ params, request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure

    const order = findOrder(params.id)
    if (!order) return notFound()
    const input = await readChatMessage(request)
    if (input instanceof Response) return input
    const { body, attachment } = input

    const db = getDb()
    const message: OrderMessage = {
      id: `omsg_${crypto.randomUUID()}`,
      orderId: order.id,
      author: 'staff',
      authorName: db.user.businessName,
      body,
      attachment,
      createdAt: new Date().toISOString(),
    }
    const thread = (db.orderMessages[order.id] ??= [])
    thread.push(message)
    try {
      save()
    } catch {
      thread.pop()
      return errorResponse(507, 'Demo storage is full. Reset the demo data from the dev panel.')
    }
    return HttpResponse.json<SendOrderMessageResponse>({ message }, { status: 201 })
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
    if (!sentTo) return errorResponse(409, `This customer has no ${input.channel === 'email' ? 'email address' : 'phone number'}.`)
    recordEvent(order, 'receipt', `Receipt ${input.channel === 'email' ? 'emailed' : 'texted'} to ${sentTo}`)
    save()
    return HttpResponse.json<SendReceiptResponse>({ sentTo }, { status: 202 })
  }),

  http.get('/api/settings/payments', async () => {
    const failure = await simulateNetwork()
    if (failure) return failure
    return HttpResponse.json<PaymentSettings>(getDb().payments)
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
