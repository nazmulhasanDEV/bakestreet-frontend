import { http, HttpResponse } from 'msw'
import { addDays, bakeryDay, bakeryMinute, validMinute } from '@/lib/time'
import { findCatalogItem } from '@/mocks/catalogStore'
import { STATIONS } from '@/mocks/data/orders'
import { allOrders } from '@/mocks/handlers/orders'
import { itemizedResponse, keyOf } from '@/mocks/handlers/production'
import { groupBy, ledgerMethod, listOf, MAX_RANGE_DAYS, parseRange, parseTable, tablePage } from '@/mocks/handlers/reportTools'
import { errorResponse, simulateNetwork } from '@/mocks/utils'
import type { Order, OrderItem, OrderPayment } from '@/types/orders'
import { SALES_TAX_RATE } from '@/types/quickCharge'
import type {
  ItemSalesReport,
  ItemSalesRow,
  RegisterSummary,
  RevenueDay,
  RevenueFigures,
  RevenueOrder,
  RevenueOrdersReport,
  RevenueReport,
  SalesSummaryReport,
  SalesTaxFigures,
  SalesTaxReport,
} from '@/types/reports'

const sumOf = <T>(list: T[], value: (item: T) => number) => list.reduce((sum, item) => sum + value(item), 0)
const lineTotal = (item: OrderItem) => item.quantity * item.unitPrice
const refunded = (order: Order) => sumOf(order.refunds ?? [], (r) => r.amount)
/** Revenue counts on the day the order is due, not when it was placed or paid. */
const dueDay = (order: Order) => bakeryDay(order.dueStart)

/** Orders due in the range. A canceled one only stays while money was paid on it: its refund is listed next to it. */
function recognized(url: URL, { from, to }: { from: string; to: string }): Order[] {
  const [types, fulfillments, stores] = [listOf(url, 'type'), listOf(url, 'fulfillment'), listOf(url, 'store')]
  return allOrders().filter(
    (o) =>
      dueDay(o) >= from &&
      dueDay(o) <= to &&
      (o.status !== 'canceled' || o.payments.length > 0) &&
      (types.length === 0 || types.includes(o.type)) &&
      (fulfillments.length === 0 || fulfillments.includes(o.fulfillment)) &&
      (stores.length === 0 || stores.includes(o.store.id)),
  )
}

/** What was sold: every line of the orders due in the range, keypad amounts and to-go included, canceled orders not. */
function linesSold(from: string, to: string, stores: string[]): { order: Order; item: OrderItem }[] {
  return allOrders()
    .filter((o) => o.status !== 'canceled' && dueDay(o) >= from && dueDay(o) <= to && (stores.length === 0 || stores.includes(o.store.id)))
    .flatMap((order) => order.items.map((item) => ({ order, item })))
}

function figuresOf(orders: Order[]): RevenueFigures {
  const figures = {
    subtotal: sumOf(orders, (o) => sumOf(o.items, lineTotal)),
    delivery: sumOf(orders, (o) => o.delivery?.fee ?? 0),
    discount: sumOf(orders, (o) => o.discount ?? 0),
    tips: sumOf(orders, (o) => o.tip),
    tax: sumOf(orders, (o) => o.tax),
    convenienceFee: 0,
  }
  const total = figures.subtotal + figures.delivery - figures.discount + figures.tips + figures.tax + figures.convenienceFee
  return { ...figures, total, refunds: sumOf(orders, refunded) }
}

/** An order's items split into what was taxed and what wasn't, each less its share of the discount. */
function taxSplit(order: Order): { taxed: number; untaxed: number } {
  const subtotal = sumOf(order.items, lineTotal)
  const net = subtotal - (order.discount ?? 0)
  if (order.tax === 0 || subtotal === 0) return { taxed: 0, untaxed: net }
  const marked = sumOf(order.items.filter((i) => i.taxable), lineTotal)
  // Not recorded which items were taxed: worked back from the tax.
  const taxed = marked > 0 ? Math.round((marked * net) / subtotal) : Math.min(net, Math.round(order.tax / SALES_TAX_RATE))
  return { taxed, untaxed: net - taxed }
}

/** The tax in what was given back: the same share of the refund as of the order. */
const taxRefunded = (order: Order) => (order.total + order.tip > 0 ? Math.round((refunded(order) * order.tax) / (order.total + order.tip)) : 0)

export const salesReportHandlers = [
  http.get('/api/reports/item-sales', async ({ request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure
    const url = new URL(request.url)
    const range = parseRange(url)
    if (range.error) return range.error
    const table = parseTable(url, ['sales', 'quantity', 'name'], 'sales')
    if (table.error) return table.error

    const rows = [...groupBy(linesSold(range.from, range.to, listOf(url, 'store')), ({ item }) => keyOf(item))].map(([id, lines]): ItemSalesRow => {
      const item = lines[0]!.item
      const catalogItem = findCatalogItem(id)
      const custom = item.kind === 'custom'
      return {
        id,
        name: catalogItem?.name ?? item.name,
        custom,
        // Each custom item has its own photo, so the row has none.
        imageUrl: custom ? null : (catalogItem?.imageUrl ?? item.imageUrl),
        quantity: sumOf(lines, (l) => l.item.quantity),
        sales: sumOf(lines, (l) => lineTotal(l.item)),
      }
    })
    return HttpResponse.json<ItemSalesReport>(tablePage(rows, table, (a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id)))
  }),

  http.get('/api/reports/item-sales/items', async ({ request }) => (await simulateNetwork()) ?? itemizedResponse(new URL(request.url), linesSold)),

  http.get('/api/reports/revenue', async ({ request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure
    const url = new URL(request.url)
    const range = parseRange(url)
    if (range.error) return range.error
    const table = parseTable(url, ['date', 'orders', 'total', 'refunds'], 'date')
    if (table.error) return table.error

    const orders = recognized(url, range)
    const byDay = groupBy(orders, dueDay)
    const days = [...byDay].map(([date, list]): RevenueDay => ({ date, orders: list.length, ...figuresOf(list) }))
    const chart: RevenueReport['chart'] = []
    for (let date = range.from; date <= range.to; date = addDays(date, 1)) chart.push({ date, total: days.find((d) => d.date === date)?.total ?? 0 })
    return HttpResponse.json<RevenueReport>({
      totalAmount: sumOf(days, (d) => d.total),
      orderCount: orders.length,
      chart,
      ...tablePage(days, table, (a, b) => b.date.localeCompare(a.date)),
    })
  }),

  http.get('/api/reports/revenue/orders', async ({ request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure
    const url = new URL(request.url)
    const range = parseRange(url)
    if (range.error) return range.error
    const table = parseTable(url, ['at', 'total', 'refunds'], 'at')
    if (table.error) return table.error

    const rows = recognized(url, range).map((o): RevenueOrder => ({
      id: o.id,
      number: o.number,
      at: o.createdAt,
      customerName: o.customer.id ? o.customer.name : null,
      ...figuresOf([o]),
    }))
    return HttpResponse.json<RevenueOrdersReport>(tablePage(rows, table, (a, b) => b.at.localeCompare(a.at)))
  }),

  http.get('/api/reports/sales-tax', async ({ request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure
    const url = new URL(request.url)
    const range = parseRange(url)
    if (range.error) return range.error

    const orders = recognized(url, range)
    const splits = orders.map(taxSplit)
    const collected = sumOf(orders, (o) => o.tax)
    const refundedTax = sumOf(orders, taxRefunded)
    const none: SalesTaxFigures = { applicableSales: sumOf(splits, (s) => s.untaxed), collected: 0, refunded: 0, net: 0 }
    const taxed: SalesTaxFigures = { applicableSales: sumOf(splits, (s) => s.taxed), collected, refunded: refundedTax, net: collected - refundedTax }
    return HttpResponse.json<SalesTaxReport>({
      rates: [
        { id: 'none', name: 'No Tax', rate: 0, ...none },
        { id: 'sales-tax', name: 'Sales Tax', rate: SALES_TAX_RATE, ...taxed },
      ],
      total: { ...taxed, applicableSales: none.applicableSales + taxed.applicableSales },
    })
  }),

  // Register by register: orders placed and payments taken between two moments on the bakery's clock.
  http.get('/api/reports/sales-summary', async ({ request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure
    const url = new URL(request.url)
    const from = validMinute(url.searchParams.get('from'))
    const to = validMinute(url.searchParams.get('to'))
    const fieldErrors: Record<string, string> = {}
    if (!from) fieldErrors.from = 'Enter a valid from date and time.'
    if (!to) fieldErrors.to = 'Enter a valid to date and time.'
    if (from && to && from > to) fieldErrors.to = 'To date must be on or after the from date.'
    if (from && to && (Date.parse(to) - Date.parse(from)) / 86_400_000 > MAX_RANGE_DAYS) fieldErrors.to = 'Choose a range of one year or less.'
    if (!from || !to || Object.keys(fieldErrors).length > 0) return errorResponse(400, Object.values(fieldErrors)[0]!, fieldErrors)
    const stores = listOf(url, 'store')
    const within = (at: string) => bakeryMinute(at) >= from && bakeryMinute(at) <= to

    const registers = STATIONS.flatMap((station): RegisterSummary[] => {
      const orders = allOrders().filter((o) => o.station === station.id && (stores.length === 0 || stores.includes(o.store.id)))
      const placed = orders.filter((o) => o.status !== 'canceled' && within(o.createdAt))
      const everyPayment = orders.flatMap((o) => o.payments)
      const taken = everyPayment.filter((p) => within(p.paidAt))
      if (placed.length === 0 && taken.length === 0) return []

      const figure = (list: OrderPayment[]) => ({ amount: sumOf(list, (p) => p.amount), count: list.length })
      const byMethod = groupBy(taken, ledgerMethod)
      const cards = byMethod.get('card') ?? []
      const cash = figure(byMethod.get('cash') ?? [])
      const opening = sumOf(everyPayment.filter((p) => p.method === 'cash' && bakeryMinute(p.paidAt) < from), (p) => p.amount)
      return [
        {
          id: station.id,
          name: station.name,
          sales: sumOf(placed, (o) => o.total),
          tips: {
            toGo: sumOf(placed.filter((o) => o.fulfillment === 'to-go'), (o) => o.tip),
            future: sumOf(placed.filter((o) => o.fulfillment !== 'to-go'), (o) => o.tip),
          },
          taxes: sumOf(placed, (o) => o.tax),
          card: {
            ...figure(cards),
            brands: [...groupBy(cards, (p) => p.card?.brand ?? 'unknown')].map(([brand, list]) => ({ brand, ...figure(list) })).sort((a, b) => a.brand.localeCompare(b.brand)),
          },
          cash: cash.count > 0 || opening > 0 ? { ...cash, opening, expected: opening + cash.amount } : null,
          others: (['gift_card', 'check', 'other'] as const).flatMap((key) => (byMethod.has(key) ? [{ key, ...figure(byMethod.get(key)!) }] : [])),
          collected: figure(taken),
        },
      ]
    })
    return HttpResponse.json<SalesSummaryReport>({
      sales: sumOf(registers, (r) => r.sales),
      tips: sumOf(registers, (r) => r.tips.toGo + r.tips.future),
      taxes: sumOf(registers, (r) => r.taxes),
      collected: sumOf(registers, (r) => r.collected.amount),
      registers,
    })
  }),
]
