import { http, HttpResponse } from 'msw'
import { findCatalogItem } from '@/mocks/catalogStore'
import { allOrders, dayKey, parseDay } from '@/mocks/handlers/orders'
import { errorResponse, simulateNetwork } from '@/mocks/utils'
import type { Order, OrderItem } from '@/types/orders'
import {
  PRODUCTION_PAGE_SIZES,
  type ProductionColumn,
  type ProductionItemResponse,
  type ProductionLine,
  type ProductionRow,
  type ProductionSummaryResponse,
} from '@/types/production'

const MAX_RANGE_DAYS = 366
const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' })

/** The dates, stores and page of a request, checked; or the error to send. */
function parseQuery(url: URL) {
  const from = parseDay(url.searchParams.get('from'))
  const to = parseDay(url.searchParams.get('to'))
  const fieldErrors: Record<string, string> = {}
  if (!from) fieldErrors.from = 'Enter a valid from date.'
  if (!to) fieldErrors.to = 'Enter a valid to date.'
  if (from && to && from > to) fieldErrors.to = 'To date must be on or after the from date.'
  if (from && to && (to.getTime() - from.getTime()) / 86_400_000 > MAX_RANGE_DAYS) fieldErrors.to = 'Choose a range of one year or less.'
  if (Object.keys(fieldErrors).length > 0) return { error: errorResponse(400, Object.values(fieldErrors)[0]!, fieldErrors) }

  const pageSize = Number(url.searchParams.get('pageSize') ?? 100)
  const asked = Number(url.searchParams.get('page') ?? 1)
  if (!(PRODUCTION_PAGE_SIZES as readonly number[]).includes(pageSize) || !Number.isInteger(asked) || asked < 1) {
    return { error: errorResponse(400, 'Invalid "page" or "pageSize".') }
  }
  const stores = (url.searchParams.get('store') ?? '').split(',').filter(Boolean)
  return { from: dayKey(from!), to: dayKey(to!), stores, asked, pageSize }
}

/** An item's row: its catalog item, or its name when it isn't in the catalog. */
export const keyOf = (item: OrderItem) => item.itemId ?? `name:${item.name}`

/** What has to be made: every product due in the range. Canceled orders, to-go sales and keypad amounts aren't production. */
function linesDue(from: string, to: string, stores: string[]): { order: Order; item: OrderItem }[] {
  return allOrders().flatMap((order) => {
    const due = dayKey(order.dueStart)
    if (order.status !== 'confirmed' || order.fulfillment === 'to-go' || due < from || due > to) return []
    if (stores.length > 0 && !stores.includes(order.store.id)) return []
    return order.items.filter((item) => item.kind !== 'charge').map((item) => ({ order, item }))
  })
}

/** One page of the rows: the last one when a later page was asked for. */
function pageOf<T>(rows: T[], asked: number, pageSize: number) {
  const page = Math.min(asked, Math.max(1, Math.ceil(rows.length / pageSize)))
  return { items: rows.slice((page - 1) * pageSize, page * pageSize), total: rows.length, page, pageSize }
}

const sum = (rows: { quantity: number }[]) => rows.reduce((total, row) => total + row.quantity, 0)

/** Options typed by hand (or photo names), not picked from a list: shown as a column, but not offered as a filter. */
const FREE_TEXT = ['notes', 'special request', 'inscription', 'photo', 'edible image', 'tags']
function freeTextLabels(key: string): Set<string> {
  const item = findCatalogItem(key)
  const own = [item?.noteSettings?.specialRequest?.label, item?.noteSettings?.inscription?.label, item?.photoField?.label]
  return new Set([...FREE_TEXT, ...own.flatMap((label) => (label ? [label.toLowerCase()] : []))])
}

/** The itemized view: one row per order line of one item, with its size, flavor and other options as columns. `linesIn` says which order lines count. */
export function itemizedResponse(url: URL, linesIn: typeof linesDue) {
  const query = parseQuery(url)
  if (query.error) return query.error
  const key = url.searchParams.get('key') ?? ''
  const sort = url.searchParams.get('sort') ?? 'name'
  const sortBy = /^-?(name|quantity|option\[(.+)\])$/.exec(sort)
  if (!sortBy) return errorResponse(400, 'Invalid "sort".')

  const due = linesIn(query.from, query.to, query.stores).filter(({ item }) => keyOf(item) === key)
  // Nothing due in this range isn't an error, as long as there is such an item.
  const name = due[0]?.item.name ?? findCatalogItem(key)?.name ?? (key.startsWith('name:') ? key.slice(5) : '')
  if (!name) return errorResponse(404, 'This item no longer exists.')

  const freeText = freeTextLabels(key)
  const columns = new Map<string, ProductionColumn>()
  const lines = due.map(({ order, item }): ProductionLine => {
    const options: Record<string, string> = {}
    for (const { label, value } of item.options) {
      const id = label.toLowerCase()
      options[id] = options[id] ? `${options[id]}, ${value}` : value
      if (!columns.has(id)) columns.set(id, { key: id, label, values: freeText.has(id) ? null : [] })
    }
    return { id: item.id, orderId: order.id, orderNumber: order.number, name: item.name, quantity: item.quantity, options }
  })
  for (const column of columns.values()) {
    if (!column.values) continue
    // "Chocolate chip" and "Chocolate Chip" are one choice.
    const values = new Map(lines.flatMap((line) => (line.options[column.key] ? [[line.options[column.key]!.toLowerCase(), line.options[column.key]!]] : [])))
    column.values = [...values.values()].sort(collator.compare)
  }

  // A filter for a column this item doesn't have is ignored: there'd be no chip to clear it.
  const wanted = [...columns.values()].flatMap((column) => {
    const value = column.values && url.searchParams.get(`option[${column.key}]`)
    return value ? [{ key: column.key, value: value.toLowerCase() }] : []
  })
  const matching = lines.filter((line) => wanted.every((w) => line.options[w.key]?.toLowerCase() === w.value))

  const direction = sort.startsWith('-') ? -1 : 1
  const option = sortBy[2]
  const compare = (a: ProductionLine, b: ProductionLine) =>
    option ? collator.compare(a.options[option] ?? '', b.options[option] ?? '') : sortBy[1] === 'quantity' ? a.quantity - b.quantity : collator.compare(a.name, b.name)
  // Ties: the biggest quantity first, then by size, flavor…, then in order number.
  const sorted = matching.sort(
    (a, b) =>
      direction * compare(a, b) ||
      b.quantity - a.quantity ||
      [...columns.keys()].reduce((order, id) => order || collator.compare(a.options[id] ?? '', b.options[id] ?? ''), 0) ||
      a.orderNumber - b.orderNumber,
  )
  return HttpResponse.json<ProductionItemResponse>({
    name,
    quantity: sum(lines),
    filteredQuantity: sum(matching),
    columns: [...columns.values()],
    ...pageOf(sorted, query.asked, query.pageSize),
  })
}

export const productionHandlers = [
  // Added up per catalog item (two items with the same name stay apart).
  http.get('/api/production/summary', async ({ request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure

    const url = new URL(request.url)
    const query = parseQuery(url)
    if (query.error) return query.error
    const sort = url.searchParams.get('sort') ?? 'name'
    if (!/^-?(name|quantity)$/.test(sort)) return errorResponse(400, 'Invalid "sort".')

    const q = (url.searchParams.get('q') ?? '').trim().toLowerCase()
    const rows = new Map<string, ProductionRow>()
    for (const { item } of linesDue(query.from, query.to, query.stores)) {
      if (!item.name.toLowerCase().includes(q)) continue
      const key = keyOf(item)
      const row = rows.get(key) ?? { key, name: item.name, quantity: 0 }
      row.quantity += item.quantity
      rows.set(key, row)
    }

    const direction = sort.startsWith('-') ? -1 : 1
    const sorted = [...rows.values()].sort(
      (a, b) =>
        (sort.endsWith('quantity') ? direction * (a.quantity - b.quantity) : direction * collator.compare(a.name, b.name)) ||
        collator.compare(a.name, b.name) ||
        a.key.localeCompare(b.key),
    )
    return HttpResponse.json<ProductionSummaryResponse>(pageOf(sorted, query.asked, query.pageSize))
  }),

  // The itemized view of what has to be made.
  http.get('/api/production/items', async ({ request }) => (await simulateNetwork()) ?? itemizedResponse(new URL(request.url), linesDue)),
]
