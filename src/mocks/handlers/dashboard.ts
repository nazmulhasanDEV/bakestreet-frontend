import { http, HttpResponse } from 'msw'
import { STATIONS } from '@/mocks/data/orders'
import { allOrders, dayKey } from '@/mocks/handlers/orders'
import { simulateNetwork } from '@/mocks/utils'
import type { DashboardSummary, StationSummary } from '@/types/dashboard'
import type { Order, PaymentMethod, SalesChannel } from '@/types/orders'

const sumTotals = (list: Order[]) => list.reduce((sum, o) => sum + o.total, 0)

export const dashboardHandlers = [
  http.get('/api/dashboard/summary', async () => {
    const failure = await simulateNetwork()
    if (failure) return failure

    const today = dayKey(new Date())
    const orders = allOrders()
    // Today's numbers: orders placed today, cancellations excluded.
    const todays = orders.filter((o) => dayKey(o.createdAt) === today && o.status !== 'canceled')
    const paymentsToday = orders.flatMap((o) => o.payments).filter((p) => dayKey(p.paidAt) === today)
    const channels: SalesChannel[] = ['online', 'in_store', 'commercial']
    const methods: PaymentMethod[] = ['card', 'cash', 'other']
    // The same split as the End of Day report; the two add up to the total.
    const toGo = todays.filter((o) => o.fulfillment === 'to-go')
    const future = todays.filter((o) => o.fulfillment !== 'to-go')

    const stations = STATIONS.map((station): StationSummary => {
      const taken = todays.filter((o) => o.station === station.id)
      const payments = taken.flatMap((o) => o.payments)
      return {
        ...station,
        amount: sumTotals(taken),
        orderCount: taken.length,
        byMethod: methods
          .map((key) => ({ key, amount: payments.filter((p) => p.method === key).reduce((s, p) => s + p.amount, 0) }))
          .filter((m) => m.amount > 0),
      }
    })
      .filter((s) => s.orderCount > 0)
      .sort((a, b) => b.amount - a.amount)

    return HttpResponse.json<DashboardSummary>({
      stations,
      totalSales: sumTotals(todays),
      orderCount: todays.length,
      tips: todays.reduce((sum, o) => sum + o.tip, 0),
      collected: paymentsToday.reduce((sum, p) => sum + p.amount, 0),
      paymentCount: paymentsToday.length,
      channels: channels.map((key) => ({ key, amount: sumTotals(todays.filter((o) => o.channel === key)) })),
      payments: methods.map((key) => ({
        key,
        amount: paymentsToday.filter((p) => p.method === key).reduce((sum, p) => sum + p.amount, 0),
      })),
      toGo: { amount: sumTotals(toGo), orderCount: toGo.length },
      future: { amount: sumTotals(future), orderCount: future.length },
    })
  }),
]
