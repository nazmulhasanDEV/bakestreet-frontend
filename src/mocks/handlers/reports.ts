import { http, HttpResponse } from 'msw'
import { addDays, bakeryDay, validDay } from '@/lib/time'
import { cardFee } from '@/mocks/cardFee'
import { STATIONS } from '@/mocks/data/orders'
import { allOrders } from '@/mocks/handlers/orders'
import { groupBy, ledgerMethod, listOf, parseRange, parseTable, tablePage } from '@/mocks/handlers/reportTools'
import { errorResponse, simulateNetwork } from '@/mocks/utils'
import type { Order, PaymentMethod, SalesChannel } from '@/types/orders'
import type { CashDrawersReport, CustomerGroup, EndOfDayReport, LedgerReport, LedgerTransaction, Payout, PayoutsReport, PayoutTransaction, PayoutTransactionsReport, RefundRow, RefundsReport, SalesFigure, StationSales } from '@/types/reports'

const figure = (orders: Order[]): SalesFigure => ({ amount: orders.reduce((sum, o) => sum + o.total, 0), orderCount: orders.length })
const tips = (orders: Order[]) => orders.reduce((sum, o) => sum + o.tip, 0)

/** How an order counts under its station: by its first payment, "other" together with cash (as in the original report). */
function paidBy(order: Order): StationSales['byMethod'][number]['key'] {
  const method = order.payments[0]?.method
  return !method ? 'unpaid' : method === 'card' ? 'card' : 'cash'
}

const isWeekend = (day: string) => [0, 6].includes(new Date(`${day}T12:00`).getDay())

/** Card money is in the bank 2 business days after the payment; weekend payments count as Monday's (bank holidays aren't counted here). */
function bankDay(paidOn: string): string {
  let day = paidOn
  while (isWeekend(day)) day = addDays(day, 1)
  for (let left = 2; left > 0; ) {
    day = addDays(day, 1)
    if (!isWeekend(day)) left--
  }
  return day
}

/** A refund leaves with the first payout dated that day or later. Payouts are dated the day before a bank day. */
function refundBankDay(refundedOn: string): string {
  let day = addDays(refundedOn, 1)
  while (isWeekend(day)) day = addDays(day, 1)
  return day
}

/** Every payout sent so far, one per bank day, with the card payments and refunds it holds. */
function payoutsSoFar(): (Payout & { transactions: PayoutTransaction[] })[] {
  const today = bakeryDay()
  const moves = allOrders().flatMap((o) => [
    ...o.payments
      .filter((p) => p.method === 'card')
      .map((p) => ({ id: p.id, at: p.paidAt, gross: p.amount, fee: cardFee(p.amount), bank: bankDay(bakeryDay(p.paidAt)) })),
    // Refunds go back the way the order was paid; only the card ones pass through the processor.
    ...(o.payments[0]?.method === 'card' ? (o.refunds ?? []) : []).map((r) => ({
      id: r.id,
      at: r.refundedAt,
      gross: -r.amount,
      fee: 0,
      bank: refundBankDay(bakeryDay(r.refundedAt)),
    })),
  ])

  const payouts: (Payout & { transactions: PayoutTransaction[] })[] = []
  // More refunded than sold: nothing is sent, and it comes off the next payout.
  let carried: typeof moves = []
  for (const [availableOn, list] of [...groupBy(moves, (m) => m.bank)].sort(([a], [b]) => a.localeCompare(b))) {
    const held = [...carried, ...list]
    const amount = held.reduce((sum, m) => sum + m.gross - m.fee, 0)
    carried = amount > 0 ? [] : held
    const date = addDays(availableOn, -1)
    if (amount <= 0 || date > today) continue
    const id = `po_${availableOn}`
    payouts.push({
      id,
      date,
      amount,
      status: availableOn > today ? 'in_transit' : 'paid',
      availableOn,
      transactions: held.map((m) => ({ id: m.id, payoutId: id, at: m.at, gross: m.gross, fee: m.fee, net: m.gross - m.fee })),
    })
  }
  return payouts
}

/** An order without a customer record counts as its own customer. */
const customerKey = (order: Order) => order.customer.id ?? order.id

export const reportsHandlers = [
  http.get('/api/reports/end-of-day', async ({ request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure

    const url = new URL(request.url)
    const date = validDay(url.searchParams.get('date'))
    if (!date) return errorResponse(400, 'Enter a valid date.', { date: 'Enter a valid date.' })
    const stores = (url.searchParams.get('store') ?? '').split(',').filter(Boolean)

    const everywhere = allOrders()
    const orders = everywhere.filter((o) => stores.length === 0 || stores.includes(o.store.id))
    const placed = orders.filter((o) => o.status !== 'canceled' && bakeryDay(o.createdAt) === date)
    const toGo = placed.filter((o) => o.fulfillment === 'to-go')
    const future = placed.filter((o) => o.fulfillment !== 'to-go')
    const through = (channel: SalesChannel) => placed.filter((o) => o.channel === channel)

    const sources = [...groupBy(through('online'), (o) => o.source ?? 'direct')]
      .map(([name, list]) => ({ name, ...figure(list) }))
      .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name))
    const stations = [...groupBy(through('in_store'), (o) => o.station ?? 'none')]
      .map(([id, list]): StationSales => {
        const methods = groupBy(list, paidBy)
        return {
          id,
          name: STATIONS.find((s) => s.id === id)?.name ?? 'No station',
          ...figure(list),
          byMethod: (['cash', 'card', 'unpaid'] as const).flatMap((key) => (methods.has(key) ? [{ key, ...figure(methods.get(key)!) }] : [])),
        }
      })
      .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name))

    // New or repeat, and lifetime, look at every store: someone who always bought in Paoli isn't new in Bryn Mawr.
    const history = groupBy(everywhere.filter((o) => o.status !== 'canceled' && bakeryDay(o.createdAt) <= date), customerKey)
    const customers = [...groupBy(future, customerKey)].map(([id, list]) => ({
      id,
      name: list[0]!.customer.name,
      amount: figure(list).amount,
      lifetime: figure(history.get(id) ?? list),
      isNew: !history.get(id)?.some((o) => bakeryDay(o.createdAt) < date),
    }))
    const group = (isNew: boolean): CustomerGroup => {
      const members = customers.filter((c) => c.isNew === isNew).sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name))
      return {
        amount: members.reduce((sum, c) => sum + c.amount, 0),
        customerCount: members.length,
        top: members.slice(0, 5).map(({ isNew: _isNew, ...customer }) => customer),
      }
    }

    // Money taken that day, also for orders placed earlier or canceled since.
    const payments = orders.flatMap((o) => o.payments).filter((p) => bakeryDay(p.paidAt) === date)
    const byMethod = (['card', 'cash', 'other'] as PaymentMethod[]).map((key) => {
      const list = payments.filter((p) => p.method === key)
      return { key, amount: list.reduce((sum, p) => sum + p.amount, 0), count: list.length }
    })

    return HttpResponse.json<EndOfDayReport>({
      sales: {
        ...figure(placed),
        toGo: { ...figure(toGo), tips: tips(toGo) },
        future: { ...figure(future), tips: tips(future) },
        online: { ...figure(through('online')), sources },
        inStore: { ...figure(through('in_store')), stations },
        commercial: figure(through('commercial')),
        customers: { new: group(true), repeat: group(false) },
      },
      transactions: { amount: payments.reduce((sum, p) => sum + p.amount, 0), count: payments.length, byMethod },
    })
  }),

  // Every cash payment, in the drawer of the station that took it. Balances run on from day to day: nothing is ever taken out.
  http.get('/api/reports/cash-drawers', async ({ request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure

    const url = new URL(request.url)
    const range = parseRange(url)
    if (range.error) return range.error
    const { from, to } = range
    const stores = (url.searchParams.get('store') ?? '').split(',').filter(Boolean)

    const cash = allOrders()
      .filter((o) => stores.length === 0 || stores.includes(o.store.id))
      .flatMap((o) => o.payments.filter((p) => p.method === 'cash').map((p) => ({ ...p, station: o.station ?? 'none', day: bakeryDay(p.paidAt) })))
      .sort((a, b) => a.paidAt.localeCompare(b.paidAt))
    const sum = (list: { amount: number }[]) => list.reduce((total, p) => total + p.amount, 0)
    const order = (id: string) => STATIONS.findIndex((s) => s.id === id)

    const days = [...groupBy(cash.filter((p) => p.day >= from && p.day <= to), (p) => p.day)].reverse().map(([date, list]) => ({
      date,
      net: sum(list),
      drawers: [...groupBy(list, (p) => p.station)]
        .sort(([a], [b]) => order(a) - order(b))
        .map(([id, entries]) => {
          const station = STATIONS.find((s) => s.id === id)
          const opening = sum(cash.filter((p) => p.station === id && p.day < date))
          return {
            id,
            name: station?.name ?? 'No station',
            badge: station?.badge ?? '–',
            opening,
            net: sum(entries),
            closing: opening + sum(entries),
            entries: entries.map((p) => ({ id: p.id, kind: 'sale' as const, amount: p.amount, at: p.paidAt, takenBy: p.takenBy })),
          }
        }),
    }))
    return HttpResponse.json<CashDrawersReport>({ days })
  }),

  http.get('/api/reports/payouts', async ({ request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure

    const url = new URL(request.url)
    const range = parseRange(url)
    if (range.error) return range.error
    const table = parseTable(url, ['date', 'amount', 'status', 'availableOn'], 'date')
    if (table.error) return table.error

    const payouts = payoutsSoFar()
      .filter((p) => p.date >= range.from && p.date <= range.to)
      .map(({ transactions: _transactions, ...payout }) => payout)
    return HttpResponse.json<PayoutsReport>({
      totalAmount: payouts.reduce((sum, p) => sum + p.amount, 0),
      ...tablePage(payouts, table, (a, b) => b.date.localeCompare(a.date)),
    })
  }),

  // "Get detailed report": what those payouts are made of.
  http.get('/api/reports/payouts/transactions', async ({ request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure

    const url = new URL(request.url)
    const range = parseRange(url)
    if (range.error) return range.error
    const table = parseTable(url, ['at', 'gross', 'fee', 'net'], 'at')
    if (table.error) return table.error

    const transactions = payoutsSoFar()
      .filter((p) => p.date >= range.from && p.date <= range.to)
      .flatMap((p) => p.transactions)
    return HttpResponse.json<PayoutTransactionsReport>(tablePage(transactions, table, (a, b) => b.at.localeCompare(a.at)))
  }),

  http.get('/api/reports/refunds', async ({ request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure

    const url = new URL(request.url)
    const range = parseRange(url)
    if (range.error) return range.error
    const table = parseTable(url, ['at'], 'at')
    if (table.error) return table.error
    const stores = listOf(url, 'store')

    const refunds = allOrders()
      .filter((o) => stores.length === 0 || stores.includes(o.store.id))
      .flatMap((o) =>
        (o.refunds ?? []).map((r): RefundRow => ({
          id: r.id,
          orderId: o.id,
          orderNumber: o.number,
          at: r.refundedAt,
          amount: r.amount,
          by: r.refundedBy,
          reason: r.reason,
          note: r.note,
          customerName: o.customer.id ? o.customer.name : null,
        })),
      )
      .filter((r) => bakeryDay(r.at) >= range.from && bakeryDay(r.at) <= range.to)
    return HttpResponse.json<RefundsReport>({
      totalAmount: refunds.reduce((sum, r) => sum + r.amount, 0),
      // Oldest first, as in the original.
      ...tablePage(refunds, { ...table, direction: 1 }, () => 0),
    })
  }),

  // Every payment taken, by any method; refunds have their own report.
  http.get('/api/reports/transactions', async ({ request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure

    const url = new URL(request.url)
    const range = parseRange(url)
    if (range.error) return range.error
    const table = parseTable(url, ['at', 'gross', 'fee', 'net'], 'at')
    if (table.error) return table.error
    const stores = listOf(url, 'store')
    const stations = listOf(url, 'station')

    const ledger = allOrders()
      .filter((o) => (stores.length === 0 || stores.includes(o.store.id)) && (stations.length === 0 || stations.includes(o.station ?? '')))
      .flatMap((o) =>
        o.payments.map((p): LedgerTransaction => {
          const fee = p.method === 'card' ? cardFee(p.amount) : 0
          const online = o.channel === 'online'
          return {
            id: p.id,
            orderId: o.id,
            orderNumber: o.number,
            at: p.paidAt,
            gross: p.amount,
            fee,
            net: p.amount - fee,
            method: ledgerMethod(p),
            online,
            card: p.card ?? null,
            staff: online ? null : p.takenBy,
            station: STATIONS.find((s) => s.id === o.station)?.name ?? null,
          }
        }),
      )
      .filter((t) => bakeryDay(t.at) >= range.from && bakeryDay(t.at) <= range.to)
    const byMethod = (['card', 'cash', 'gift_card', 'check', 'other'] as const)
      .map((key) => {
        const list = ledger.filter((t) => t.method === key)
        return { key, amount: list.reduce((sum, t) => sum + t.gross, 0), count: list.length }
      })
      .filter((m) => m.count > 0 || m.key === 'card' || m.key === 'cash')
    return HttpResponse.json<LedgerReport>({
      totalAmount: ledger.reduce((sum, t) => sum + t.gross, 0),
      byMethod,
      ...tablePage(ledger, table, (a, b) => b.at.localeCompare(a.at)),
    })
  }),
]
