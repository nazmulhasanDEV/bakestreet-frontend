import { http, HttpResponse } from 'msw'
import { STOREFRONT_URL } from '@/mocks/storefront'
import { getDb, save } from '@/mocks/db'
import { createQuoteMessagesSeed, createQuotesSeed, createSentQuotesSeed, quoteExtras, sentQuoteItems } from '@/mocks/data/quotes'
import { dayKey, parseDay, readChatMessage } from '@/mocks/handlers/orders'
import { ITEM_TYPES } from '@/mocks/data/catalog'
import { priceLine } from '@/mocks/handlers/itemizedOrders'
import { SALES_TAX_RATE } from '@/types/quickCharge'
import { errorResponse, isEmptyDataForced, simulateNetwork } from '@/mocks/utils'
import { CANCEL_NOTE_MAX_LENGTH, CANCEL_REASONS, PRODUCTION_NOTES_MAX_LENGTH, UNABLE_TO_FULFILL, QUOTE_DAYS, type CancelQuoteRequest, type SendQuoteRequest, type UpdateQuoteRequest } from '@/types/quotes'
import type { ListQuotesResponse, QuotedItem, QuoteMessage, QuoteMessagesResponse, QuoteRequest, QuoteResponse, SendQuoteMessageResponse } from '@/types/quotes'

/** The quote requests (seeded on first use, so older saved demo data gets them too). */
export function allQuotes(): QuoteRequest[] {
  const db = getDb()
  if (!db.quotes) {
    db.quotes = [...createQuotesSeed(db.customers), ...createSentQuotesSeed(db.customers)]
    save()
  } else if (!db.quotes.some((q) => q.status === 'sent')) {
    // Demo data saved before sent quotes existed.
    db.quotes.push(...createSentQuotesSeed(db.customers))
    save()
  }
  // Requests saved before servings, place and budget existed.
  db.quotes.forEach((q, i) => {
    if (q.servings === undefined) Object.assign(q, quoteExtras(i))
    if (q.productionNotes === undefined) q.productionNotes = null
    if (q.quote && !q.quote.items) Object.assign(q.quote, sentQuoteItems(q.id, q.quote.total, q.quote.itemCount, q.photos[0] ?? null, i))
  })
  return isEmptyDataForced() ? [] : db.quotes
}

const shareUrl = (q: QuoteRequest) => `${STOREFRONT_URL}/quote/${q.id}`

/** Chats about quotes, per quote id (a few seeded on first use). */
function quoteThreads(): Record<string, QuoteMessage[]> {
  const db = getDb()
  db.quoteMessages ??= createQuoteMessagesSeed(allQuotes(), db.user.businessName)
  return db.quoteMessages
}

/** The line as Edit Quote opens it again (without the item it replaced). */
function withoutQuoteItemId<T extends { quoteItemId?: string }>(line: T): Omit<T, 'quoteItemId'> {
  const kept = { ...line }
  delete kept.quoteItemId
  return kept
}

export const quoteHandlers = [
  http.get('/api/quotes', async ({ request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure
    const url = new URL(request.url)
    const view = url.searchParams.get('view') ?? 'pending'
    const now = new Date().toISOString()
    let items: QuoteRequest[]
    if (view === 'pending') {
      items = allQuotes().filter((q) => q.status === 'pending')
    } else if (view === 'active') {
      items = allQuotes().filter((q) => q.status === 'sent' && q.quote !== undefined && q.quote.expiresAt > now)
    } else if (view === 'range') {
      const from = parseDay(url.searchParams.get('from'))
      const to = parseDay(url.searchParams.get('to'))
      const fieldErrors: Record<string, string> = {}
      if (!from) fieldErrors.from = 'Enter a valid from date.'
      if (!to) fieldErrors.to = 'Enter a valid to date.'
      if (from && to && from > to) fieldErrors.to = 'To date must be on or after the from date.'
      if (from && to && (to.getTime() - from.getTime()) / 86_400_000 > 366) fieldErrors.to = 'Choose a range of one year or less.'
      if (Object.keys(fieldErrors).length) return errorResponse(400, Object.values(fieldErrors)[0]!, fieldErrors)
      // Every quote (waiting or sent) whose event falls in the range.
      const fromKey = dayKey(from!)
      const toKey = dayKey(to!)
      items = allQuotes().filter((q) => {
        const key = dayKey(q.eventDate)
        return key >= fromKey && key <= toKey
      })
    } else {
      return errorResponse(400, '"view" must be pending, active or range.')
    }
    items = [...items].sort((a, b) => a.eventDate.localeCompare(b.eventDate))
    return HttpResponse.json<ListQuotesResponse>({ items, total: items.length })
  }),

  http.get('/api/quotes/:id', async ({ params }) => {
    const failure = await simulateNetwork()
    if (failure) return failure
    const quote = allQuotes().find((q) => q.id === params.id)
    if (!quote) return errorResponse(404, 'This quote request no longer exists.')
    return HttpResponse.json<QuoteResponse>({ quote, shareUrl: shareUrl(quote) })
  }),

  http.get('/api/quotes/:id/messages', async ({ params }) => {
    const failure = await simulateNetwork()
    if (failure) return failure
    const quote = allQuotes().find((q) => q.id === params.id)
    if (!quote) return errorResponse(404, 'This quote request no longer exists.')
    return HttpResponse.json<QuoteMessagesResponse>({ messages: quoteThreads()[quote.id] ?? [] })
  }),

  http.post('/api/quotes/:id/messages', async ({ params, request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure
    const quote = allQuotes().find((q) => q.id === params.id)
    if (!quote) return errorResponse(404, 'This quote request no longer exists.')
    const input = await readChatMessage(request)
    if (input instanceof Response) return input
    const message: QuoteMessage = {
      id: `qmsg_${crypto.randomUUID()}`,
      quoteId: quote.id,
      author: 'staff',
      authorName: getDb().user.businessName,
      body: input.body,
      attachment: input.attachment,
      createdAt: new Date().toISOString(),
    }
    const thread = (quoteThreads()[quote.id] ??= [])
    thread.push(message)
    try {
      save()
    } catch {
      thread.pop()
      return errorResponse(507, 'Demo storage is full. Reset the demo data from the dev panel.')
    }
    return HttpResponse.json<SendQuoteMessageResponse>({ message }, { status: 201 })
  }),

  http.patch('/api/quotes/:id', async ({ params, request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure
    const quote = allQuotes().find((q) => q.id === params.id)
    if (!quote) return errorResponse(404, 'This quote request no longer exists.')
    let input: UpdateQuoteRequest
    try {
      input = (await request.json()) as UpdateQuoteRequest
    } catch {
      return errorResponse(400, 'Request body must be JSON.')
    }
    if (input.productionNotes !== undefined) {
      const notes = input.productionNotes
      if (notes !== null && typeof notes !== 'string') return errorResponse(400, 'Check the production notes.')
      if (notes && notes.length > PRODUCTION_NOTES_MAX_LENGTH) {
        return errorResponse(400, `Keep production notes under ${PRODUCTION_NOTES_MAX_LENGTH} characters.`, { productionNotes: 'Too long.' })
      }
    }
    const editsQuote = (['items', 'lines', 'eventDate', 'pickup', 'delivery', 'collectTax', 'expiresAt'] as const).some((k) => input[k] !== undefined)
    let lineItems: QuotedItem[] | null = null
    let expiresAt: Date | null = null
    if (editsQuote) {
      if (quote.status !== 'sent' || !quote.quote) return errorResponse(409, 'Only sent quotes can be edited.')
      if (quote.order) return errorResponse(409, 'This quote has already been ordered.')
      if (input.lines !== undefined) {
        // Edit Quote: new or changed items priced like Create Order; untouched ones kept as quoted.
        if (!Array.isArray(input.lines) || input.lines.length === 0) return errorResponse(400, 'Add at least one item.', { items: 'Add at least one item.' })
        if (input.lines.length > 20) return errorResponse(400, 'Up to 20 items.', { items: 'Up to 20 items.' })
        lineItems = []
        for (const [n, line] of input.lines.entries()) {
          const before = quote.quote.items.find((x) => x.id === line.quoteItemId)
          if ('keep' in line) {
            if (!before) return errorResponse(409, 'This quote changed meanwhile. Reload it and try again.')
            if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 999) return errorResponse(400, `Item ${n + 1}: enter a quantity from 1 to 999.`)
            lineItems.push({ ...before, quantity: line.quantity })
            continue
          }
          const priced = priceLine({ ...line, options: line.options ?? [], photoIds: line.photoIds ?? [] }, n)
          if (typeof priced === 'string') return errorResponse(400, priced)
          const custom = line.itemId === 'custom'
          lineItems.push({
            ...priced.item,
            id: before?.id ?? `${quote.id}_item_${Date.now().toString(36)}_${n}`,
            unitPrice: priced.unit,
            imageUrl: priced.item.imageUrl ?? (before ? before.imageUrl : custom ? (quote.photos[0] ?? null) : null),
            taxable: line.taxable === true,
            line: withoutQuoteItemId(line),
          })
        }
      }
      if (input.collectTax !== undefined && typeof input.collectTax !== 'boolean') return errorResponse(400, 'Check Collect Sales Tax.')
      if (input.expiresAt !== undefined) {
        expiresAt = new Date(input.expiresAt)
        if (Number.isNaN(expiresAt.getTime())) return errorResponse(400, 'Enter a valid expiration.', { expiresAt: 'Enter a valid date and time.' })
        if (expiresAt <= new Date()) return errorResponse(400, 'The expiration must be in the future.', { expiresAt: 'Pick a later time.' })
        if (expiresAt.getTime() > Date.now() + 365 * 86_400_000) return errorResponse(400, 'The expiration can be at most a year away.', { expiresAt: 'Pick an earlier date.' })
      }
      if (input.items !== undefined) {
        if (!Array.isArray(input.items) || input.items.length === 0) return errorResponse(400, 'Add at least one item.', { items: 'Add at least one item.' })
        if (input.items.length > 20) return errorResponse(400, 'Up to 20 items.', { items: 'Up to 20 items.' })
        for (const it of input.items) {
          if (typeof it?.name !== 'string' || !it.name.trim() || it.name.trim().length > 60) return errorResponse(400, 'Give every item a name (up to 60 characters).', { items: 'Name every item.' })
          if (!Number.isInteger(it.quantity) || it.quantity < 1 || it.quantity > 99) return errorResponse(400, 'Quantities must be 1 to 99.', { items: 'Check the quantities.' })
          if (!Number.isInteger(it.unitPrice) || it.unitPrice < 1 || it.unitPrice > 1_000_000) return errorResponse(400, 'Prices must be $0.01 to $10,000.', { items: 'Check the prices.' })
        }
      }
      if (input.eventDate !== undefined) {
        const day = parseDay(input.eventDate)
        if (!day) return errorResponse(400, 'Enter a valid date.', { eventDate: 'Enter a valid date.' })
        if (dayKey(day) < dayKey(new Date())) return errorResponse(400, 'Pick today or a later date.', { eventDate: 'Pick today or a later date.' })
      }
      const pickup = input.pickup ?? quote.quote.pickup
      const delivery = input.delivery ?? quote.quote.delivery
      if (!pickup && !delivery) return errorResponse(400, 'Offer store pickup, delivery, or both.', { fulfillment: 'Offer store pickup, delivery, or both.' })
    }

    if (input.productionNotes !== undefined) quote.productionNotes = input.productionNotes?.trim() || null
    if (editsQuote && quote.quote) {
      const sent = quote.quote
      if (input.items) {
        // Keep each existing item's photo and details; new items start plain.
        sent.items = input.items.map((it, n) => {
          const before = sent.items.find((x) => x.id === it.id)
          return { id: before?.id ?? `${quote.id}_item_${Date.now().toString(36)}_${n}`, name: it.name.trim(), quantity: it.quantity, unitPrice: it.unitPrice, imageUrl: before?.imageUrl ?? null, options: before?.options ?? [] }
        })
      }
      if (lineItems) sent.items = lineItems
      if (input.collectTax !== undefined) sent.collectTax = input.collectTax
      if (expiresAt) sent.expiresAt = expiresAt.toISOString()
      const taxable = sent.items.filter((it) => it.taxable).reduce((sum, it) => sum + it.quantity * it.unitPrice, 0)
      sent.tax = sent.collectTax ? Math.round(taxable * SALES_TAX_RATE) : 0
      sent.total = sent.items.reduce((sum, it) => sum + it.quantity * it.unitPrice, 0) + sent.tax
      sent.itemCount = sent.items.reduce((sum, it) => sum + it.quantity, 0)
      sent.sentAt = new Date().toISOString()
      sent.sentBy = getDb().user.name
      if (input.eventDate) {
        const [y, m, d] = input.eventDate.split('-').map(Number) as [number, number, number]
        quote.eventDate = new Date(y, m - 1, d, 12).toISOString()
      }
      if (input.pickup !== undefined) sent.pickup = input.pickup
      if (input.delivery !== undefined) sent.delivery = input.delivery
    }
    save()
    return HttpResponse.json<QuoteResponse>({ quote, shareUrl: shareUrl(quote) })
  }),

  http.post('/api/quotes/:id/cancel', async ({ params, request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure
    const quote = allQuotes().find((q) => q.id === params.id)
    if (!quote) return errorResponse(404, 'This quote request no longer exists.')
    if (quote.status === 'canceled') return errorResponse(409, 'This quote is already canceled.')
    const raw = await request.text()
    let body: CancelQuoteRequest = {}
    try {
      body = raw ? (JSON.parse(raw) as CancelQuoteRequest) : {}
    } catch {
      return errorResponse(400, 'Request body must be JSON.')
    }
    const reason = body.reason
    if (reason !== undefined && !CANCEL_REASONS.includes(reason)) return errorResponse(400, 'Choose a reason.', { reason: 'Choose a reason.' })
    const note = reason === UNABLE_TO_FULFILL && typeof body.note === 'string' ? body.note.trim() : ''
    if (note.length > CANCEL_NOTE_MAX_LENGTH) {
      const message = `The reason can be at most ${CANCEL_NOTE_MAX_LENGTH} characters.`
      return errorResponse(400, message, { note: message })
    }
    const now = new Date().toISOString()
    quote.status = 'canceled'
    quote.canceledAt = now
    quote.canceledBy = getDb().user.name
    quote.cancelReason = reason ?? null
    quote.cancelNote = note || null
    // The note reaches the customer as a message from the bakery.
    if (note) (quoteThreads()[quote.id] ??= []).push({ id: `qmsg_${crypto.randomUUID()}`, quoteId: quote.id, author: 'staff', authorName: getDb().user.businessName, body: note, attachment: null, createdAt: now })
    save()
    return HttpResponse.json<QuoteResponse>({ quote, shareUrl: shareUrl(quote) })
  }),

  http.post('/api/quotes/:id/send', async ({ params, request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure
    const quote = allQuotes().find((q) => q.id === params.id)
    if (!quote) return errorResponse(404, 'This quote request no longer exists.')
    if (quote.status !== 'pending') return errorResponse(409, quote.status === 'sent' ? 'This quote was already sent.' : 'This quote is canceled.')
    const { items = [] } = (await request.json().catch(() => ({}))) as Partial<SendQuoteRequest>
    if (!items.length) return errorResponse(400, 'Add at least one item.', { items: 'Add at least one item.' })
    for (const item of items) {
      if (!Number.isInteger(item.price) || item.price < 1 || item.price > 1_000_000) return errorResponse(400, 'Enter a price from $0.01 to $10,000.', { price: 'Check the price.' })
      if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) return errorResponse(400, 'Enter a quantity from 1 to 99.', { quantity: 'Check the quantity.' })
    }
    const sentAt = new Date()
    const expiresAt = new Date(sentAt.getTime() + QUOTE_DAYS * 86_400_000).toISOString()
    const quoted = items.map((item, i) => {
      const name = item.name.trim() || 'Custom Order'
      // Same as "+ Custom item": the typed price plus what the chosen variants add.
      const type = ITEM_TYPES.find((t) => t.name === name)
      const extra = item.variants.reduce((sum, v) => {
        const listed = type?.variants.find((x) => x.name === v.name)
        return sum + (listed?.values.includes(v.value) ? (listed.prices?.[v.value] ?? 0) : (v.amount ?? 0))
      }, 0)
      const options = item.variants.map((v) => ({ label: v.name, value: v.value.trim() }))
      if (item.inscription?.trim()) options.push({ label: 'Inscription', value: item.inscription.trim() })
      if (item.note.trim()) options.push({ label: 'Notes', value: item.note.trim() })
      if (item.tags?.length) options.push({ label: 'Tags', value: item.tags.join(', ') })
      return { id: `item_${quote.id}_${i + 1}`, name, quantity: item.quantity, unitPrice: item.price + extra, imageUrl: quote.photos[0] ?? null, options }
    })
    quote.quote = {
      total: quoted.reduce((sum, x) => sum + x.quantity * x.unitPrice, 0),
      itemCount: quoted.reduce((sum, x) => sum + x.quantity, 0),
      sentAt: sentAt.toISOString(),
      sentBy: getDb().user.name,
      expiresAt,
      items: quoted as NonNullable<QuoteRequest['quote']>['items'],
      pickup: true,
      delivery: false,
    }
    quote.status = 'sent'
    save()
    return HttpResponse.json<QuoteResponse>({ quote, shareUrl: shareUrl(quote) })
  }),
]
