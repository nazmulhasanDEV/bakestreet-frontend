import { http, HttpResponse } from 'msw'
import { getDb, save, StorageFullError } from '@/mocks/db'
import { findCatalogItem } from '@/mocks/catalogStore'
import { withPremiums } from '@/mocks/premiums'
import { ITEM_TYPES } from '@/mocks/data/catalog'
import { STORES } from '@/mocks/data/orders'
import { dayKey, parseDay } from '@/mocks/handlers/orders'
import { findLibraryPhoto } from '@/mocks/handlers/photos'
import { allQuotes } from '@/mocks/handlers/quotes'
import { BRAND_LABELS, DECLINE_LAST4, resolveCustomer } from '@/mocks/handlers/quickCharge'
import { storedPhone } from '@/mocks/phone'
import { errorResponse, simulateNetwork } from '@/mocks/utils'
import { choicePrice, layerParts, offeredChoices } from '@/lib/optionPricing'
import type { CatalogChoice } from '@/types/catalog'
import { MAX_ORDER_LINES, type CreateOrderRequest, type CreateOrderResponse } from '@/types/itemizedOrders'
import { DELIVERY_FEE_MAX, DELIVERY_PROVIDERS, PICKUP_HOURS, type Order, type OrderItem, type OrderPayment } from '@/types/orders'
import { SALES_TAX_RATE } from '@/types/quickCharge'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MAX_CUSTOM_PRICE = 1_000_000
const money = (c: number) => `$${(c / 100).toFixed(2)}`
const isInt = (n: unknown, min: number, max: number): n is number => Number.isInteger(n) && (n as number) >= min && (n as number) <= max

/** Checks one cart line against the catalog and prices it there. Returns the order item or an error message. */
function priceLine(line: CreateOrderRequest['lines'][number], index: number): { item: OrderItem; unit: number } | string {
  const n = `Item ${index + 1}`
  if (line?.itemId === 'custom') return priceCustomLine(line, n)
  const found = findCatalogItem(line?.itemId)
  const item = found && withPremiums(found)
  if (!item) return `${n} is no longer in the catalog. Remove it and add it again.`
  if (!isInt(line.quantity, 1, 999)) return `${item.name}: enter a quantity from 1 to 999.`
  if (!Array.isArray(line.options) || line.options.some((o) => !item.optionGroups.some((g) => g.id === o?.groupId))) return `${item.name}: choose an option in every section.`

  let unit = 0
  // The size and its price, for what add-ons cost with it (the base group always comes first).
  let size: CatalogChoice | null = null
  let basePrice = 0
  const options: OrderItem['options'] = []
  for (const group of item.optionGroups) {
    const what = group.name.toLowerCase()
    const offered = offeredChoices(group, size)
    // Not offered with this size (a single cake's filling).
    if (group.choices.length && !offered.length) continue
    const parts = layerParts(group, size)
    const picked = line.options.filter((o) => o.groupId === group.id)
    // Optional groups (added with "Field is Required" off) may be skipped.
    if (!picked.length) {
      if (group.required === false) continue
      return `${item.name}: choose a ${what}.`
    }
    if (picked.length !== parts.length) return `${item.name}: choose ${parts.length > 1 ? `${parts.length} ${what}s` : `one ${what}`}.`
    const names: string[] = []
    let price = 0
    for (const [n, pick] of picked.entries()) {
      let name: string
      if (pick.choiceId === null) {
        // CUSTOM: the cashier's own name and price.
        name = typeof pick.name === 'string' ? pick.name.trim() : ''
        if (!group.allowCustom) return `${item.name}: ${group.name} can't be custom.`
        if (!name || name.length > 40) return `${item.name}: enter the custom ${what} (up to 40 characters).`
        // The surcharge is optional: a custom choice with none costs nothing extra (even a custom size).
        if (!isInt(pick.price, 0, MAX_CUSTOM_PRICE)) return `${item.name}: enter a valid surcharge for the custom ${what}.`
        price += pick.price
      } else {
        const choice = offered.find((c) => c.id === pick.choiceId)
        if (!choice) return `${item.name}: that ${what} is no longer available.`
        name = choice.name
        price += choicePrice(choice, size, basePrice) ?? 0
        if (group.kind === 'base') size = choice
      }
      names.push(parts[n] ? `${parts[n]}: ${name}` : name)
    }
    unit += price
    if (group.kind === 'base') basePrice = price
    options.push({ label: group.name, value: names.join(', '), priceDelta: price })
  }

  const request = line.notes?.specialRequest?.trim() ?? ''
  const inscription = line.notes?.inscription?.trim() ?? ''
  if ((request || inscription) && item.noteFields.length === 0) return `${item.name} doesn't take notes.`
  const ns = item.noteSettings ?? {}
  const requestMax = ns.specialRequest?.maxLength ?? 500
  const inscriptionMax = ns.inscription?.maxLength ?? 60
  if (request.length > requestMax) return `${item.name}: ${(ns.specialRequest?.label ?? 'the special request').toLowerCase()} can be at most ${requestMax} characters.`
  if (inscription.length > inscriptionMax) return `${item.name}: the inscription can be at most ${inscriptionMax} characters.`
  if (ns.specialRequest?.required && !request) return `${item.name}: ${ns.specialRequest.label} is required.`
  if (ns.inscription?.required && !inscription) return `${item.name}: ${ns.inscription.label} is required.`
  if (request) options.push({ label: ns.specialRequest?.label ?? 'Special Request', value: request })
  if (inscription) options.push({ label: ns.inscription?.label ?? 'Inscription', value: inscription })

  const photoIds = Array.isArray(line.photoIds) ? line.photoIds : []
  const field = item.photoField
  if (photoIds.length > 0 && !field) return `${item.name} doesn't take photos.`
  if (field) {
    if (field.required && photoIds.length === 0) return `${item.name}: add a photo for the ${field.label.toLowerCase()}.`
    if (photoIds.length > field.maxPhotos) return `${item.name}: up to ${field.maxPhotos} photos.`
    const photos = photoIds.map(findLibraryPhoto)
    if (photos.some((p) => !p)) return `${item.name}: a photo was removed from the library. Pick it again.`
    if (photos.length) {
      // "Have Surcharge For Photo Upload": charged once, whatever the number of photos.
      const surcharge = field.surcharge ?? 0
      unit += surcharge
      options.push({ label: field.label, value: photos.map((p) => p!.name).join(', '), ...(surcharge ? { priceDelta: surcharge } : {}) })
    }
  }

  return {
    unit,
    item: { id: `item_${crypto.randomUUID()}`, itemId: item.id, name: item.name, quantity: line.quantity, unitPrice: unit, options, imageUrl: item.imageUrl },
  }
}

/** "+ Custom item": priced by hand, any name, photos from the library. */
function priceCustomLine(line: CreateOrderRequest['lines'][number], n: string): { item: OrderItem; unit: number } | string {
  const name = typeof line.custom?.name === 'string' ? line.custom.name.trim() : ''
  if (!name || name.length > 80) return `${n}: enter the item type (up to 80 characters).`
  if (!isInt(line.custom?.price, 1, MAX_CUSTOM_PRICE)) return `${name}: enter a price from $0.01 to ${money(MAX_CUSTOM_PRICE)}.`
  if (!isInt(line.quantity, 1, 999)) return `${name}: enter a quantity from 1 to 999.`
  const photoIds = Array.isArray(line.photoIds) ? line.photoIds : []
  if (photoIds.length > 10) return `${name}: up to 10 photos.`
  const photos = photoIds.map(findLibraryPhoto)
  if (photos.some((p) => !p)) return `${name}: a photo was removed from the library. Pick it again.`
  const variants = Array.isArray(line.custom?.variants) ? line.custom.variants : []
  if (variants.length > 10 || variants.some((v) => typeof v?.name !== 'string' || typeof v.value !== 'string' || !v.value.trim() || v.value.length > 80)) {
    return `${name}: check the size, flavor and other options.`
  }
  const tags = Array.isArray(line.custom?.tags) ? line.custom.tags : []
  if (tags.length > 10 || tags.some((t) => typeof t !== 'string' || !t.trim() || t.length > 30)) return `${name}: up to 10 tags of 30 characters.`
  const note = line.notes?.specialRequest?.trim() ?? ''
  if (note.length > 500) return `${name}: notes can be at most 500 characters.`
  // Choices from the item type's list may add to the typed price (a value typed by hand adds nothing).
  const kind = ITEM_TYPES.find((t) => t.name === name)
  if (variants.some((v) => v.amount !== undefined && (!Number.isInteger(v.amount) || v.amount < 0 || v.amount > 100_000))) {
    return `${name}: check the size, flavor and other options.`
  }
  // A value from the list costs what the list says; a custom one ("Add Custom Size") what was typed for it.
  const extra = variants.reduce((sum, v) => {
    const listed = kind?.variants.find((k) => k.name === v.name)
    return sum + (listed?.values.includes(v.value.trim()) ? (listed.prices?.[v.value.trim()] ?? 0) : (v.amount ?? 0))
  }, 0)
  const unit = line.custom!.price + extra
  return {
    unit,
    item: {
      id: `item_${crypto.randomUUID()}`,
      kind: 'custom',
      name,
      quantity: line.quantity,
      unitPrice: unit,
      options: [
        ...variants.map((v) => ({ label: v.name, value: v.value.trim() })),
        ...(line.notes?.inscription?.trim() ? [{ label: 'Inscription', value: line.notes.inscription.trim() }] : []),
        ...(note ? [{ label: 'Notes', value: note }] : []),
        ...(tags.length ? [{ label: 'Tags', value: tags.join(', ') }] : []),
        ...(photos.length ? [{ label: 'Photo', value: photos.map((p) => p!.name).join(', ') }] : []),
      ],
      imageUrl: photos[photos.length - 1]?.url ?? null,
    },
  }
}

export const itemizedOrderHandlers = [
  http.post('/api/orders', async ({ request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure

    let input: CreateOrderRequest
    try {
      input = (await request.json()) as CreateOrderRequest
    } catch {
      return errorResponse(400, 'Request body must be JSON.')
    }

    // ── "Create order" on a sent quote: its items at the quoted prices (the lines sent are ignored) ──
    const quote = input.quoteId === undefined ? null : allQuotes().find((q) => q.id === input.quoteId)
    if (quote === undefined) return errorResponse(404, 'This quote no longer exists.')
    if (quote) {
      if (quote.status !== 'sent' || !quote.quote) return errorResponse(409, 'Only a sent quote can become an order.')
      if (quote.order) return errorResponse(409, 'This quote has already been ordered.')
      if (new Date(quote.quote.expiresAt) <= new Date()) return errorResponse(409, 'This quote has expired. Edit it to give it a new expiry date first.')
    }

    // ── Lines (priced here; the browser's numbers are only a preview) ──
    const lines = quote ? [] : input.lines
    if (!quote && (!Array.isArray(lines) || lines.length === 0)) return errorResponse(400, 'Add at least one item.')
    if (lines.length > MAX_ORDER_LINES) return errorResponse(400, `An order can have at most ${MAX_ORDER_LINES} items.`)
    const items: OrderItem[] = quote ? quote.quote!.items.map((item) => ({ ...item, id: `oi_${crypto.randomUUID()}`, taxable: false })) : []
    let subtotal = quote ? quote.quote!.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0) : 0
    let taxable = 0
    for (const [i, line] of lines.entries()) {
      const priced = priceLine(line, i)
      if (typeof priced === 'string') return errorResponse(400, priced)
      items.push(line.taxable === true ? { ...priced.item, taxable: true } : priced.item)
      subtotal += priced.unit * line.quantity
      if (line.taxable === true) taxable += priced.unit * line.quantity
    }

    // ── Fulfillment ──
    const f = input.fulfillment
    const day = parseDay(f?.date ?? null)
    if (!day) return errorResponse(400, 'Choose a date.', { date: 'Date is required.' })
    if (dayKey(day) < dayKey(new Date())) return errorResponse(400, 'Pick today or a later date.', { date: 'Pick today or a later date.' })
    if (!isInt(f.startHour, PICKUP_HOURS.open, PICKUP_HOURS.close - 1)) return errorResponse(400, 'Choose a start time.', { startHour: 'Required.' })
    if (!isInt(f.endHour, f.startHour + 1, PICKUP_HOURS.close)) return errorResponse(400, 'The end time must be after the start time.', { endHour: 'Must be after From.' })
    let store = STORES[0]!
    let deliveryFee = 0
    if (f.type === 'pickup') {
      const found = STORES.find((s) => s.id === f.storeId)
      if (!found) return errorResponse(400, 'Choose a pickup location.', { storeId: 'Pick a pickup location.' })
      store = found
    } else if (f.type === 'delivery') {
      if (typeof f.address !== 'string' || f.address.trim().length < 5) return errorResponse(400, 'Enter the delivery address.', { address: 'Enter the delivery address.' })
      if (!DELIVERY_PROVIDERS.some((p) => p.value === f.provider)) return errorResponse(400, 'Choose a delivery provider.')
      if (!isInt(f.fee, 0, DELIVERY_FEE_MAX)) return errorResponse(400, `Enter a delivery fee up to ${money(DELIVERY_FEE_MAX)}.`, { fee: 'Invalid amount.' })
      deliveryFee = f.fee
    } else {
      return errorResponse(400, 'Choose pickup or delivery.')
    }

    // ── Customer ──
    const c = input.customer
    if (c) {
      if (c.phone && !storedPhone(c.phone)) return errorResponse(400, 'Enter a valid phone number.', { phone: 'Enter a valid phone number.' })
      if (c.email?.trim() && !EMAIL.test(c.email.trim())) return errorResponse(400, 'Enter a valid email address.', { email: 'Enter a valid email address.' })
    }
    if (input.ccEmail && !EMAIL.test(input.ccEmail.trim())) return errorResponse(400, 'Enter a valid CC email address.', { ccEmail: 'Enter a valid email address.' })

    // ── Money ──
    if (input.paymentType !== 'full') return errorResponse(400, 'Deposits aren’t available yet. Charge in full.')
    const tax = Math.round(taxable * SALES_TAX_RATE)
    const total = subtotal + tax + deliveryFee

    // ── Payment ──
    const p = input.payment
    const now = new Date()
    let change = 0
    let description: string
    if (p?.method === 'card') {
      const card = p.card
      if (!card || !/^\d{4}$/.test(card.last4) || !isInt(card.expMonth, 1, 12) || !Number.isInteger(card.expYear)) return errorResponse(400, 'Enter valid card details.')
      if (card.expYear < now.getFullYear() || (card.expYear === now.getFullYear() && card.expMonth < now.getMonth() + 1)) return errorResponse(402, 'This card has expired.')
      if (card.last4 === DECLINE_LAST4) return errorResponse(402, 'Your card was declined. Try another card or payment method.')
      description = `${BRAND_LABELS[card.brand] ?? 'Card'} ending ${card.last4}`
    } else if (p?.method === 'cash') {
      if (!Number.isInteger(p.tendered) || p.tendered < total) return errorResponse(400, `Tendered cash must cover the ${money(total)} due.`)
      change = p.tendered - total
      description = change > 0 ? `Cash · ${money(change)} change` : 'Cash'
    } else {
      return errorResponse(400, 'Choose a payment method.')
    }

    // ── Record it ──
    const db = getDb()
    const customersBefore = db.customers.length
    const customer = !c && quote ? quote.customer : resolveCustomer(c)
    const number = Math.max(0, ...db.orders.map((o) => o.number)) + 1
    const at = (hour: number) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour).toISOString()
    const payment: OrderPayment = { id: `pay_${crypto.randomUUID()}`, method: p.method, amount: total, paidAt: now.toISOString(), takenBy: getDb().user.name }
    if (p.method === 'card') payment.card = { brand: p.card.brand, last4: p.card.last4 }
    const order: Order = {
      id: `ord_${number}`,
      number,
      customer: { id: customer.id, name: customer.name, phone: customer.phone, email: customer.email },
      type: quote ? 'custom' : 'standard',
      fulfillment: f.type,
      store,
      delivery:
        f.type === 'delivery'
          ? { address: f.address.trim(), unit: f.unit?.trim() || null, instructions: f.instructions?.trim() || null, provider: f.provider, fee: f.fee }
          : null,
      status: 'confirmed',
      channel: 'in_store',
      station: 'virtual',
      dueStart: at(f.startHour),
      dueEnd: at(f.endHour),
      items,
      tax,
      total,
      tip: 0,
      payments: [payment],
      amountPaid: total,
      completedSteps: 0,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      lastPrintedAt: null,
      instructions: quote?.productionNotes ?? null,
      canceledAt: null,
    }
    db.orders.push(order)
    if (quote) quote.order = { id: order.id, number: order.number }
    try {
      save()
    } catch (error) {
      db.orders.pop()
      if (quote) quote.order = null
      db.customers.length = customersBefore
      if (error instanceof StorageFullError) return errorResponse(507, 'Demo storage is full. Reset the demo data from the dev panel.')
      throw error
    }

    return HttpResponse.json<CreateOrderResponse>({ order, total, collected: total, change, description }, { status: 201 })
  }),
]
