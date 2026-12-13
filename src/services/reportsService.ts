import { everyPage } from '@/services/everyPage'
import { apiRequest } from '@/services/http'
import type {
  CashDrawersQuery,
  CashDrawersReport,
  EndOfDayQuery,
  EndOfDayReport,
  ItemSalesQuery,
  ItemSalesReport,
  LedgerQuery,
  LedgerReport,
  PayoutTransactionsQuery,
  PayoutTransactionsReport,
  PayoutsQuery,
  PayoutsReport,
  RefundsQuery,
  RefundsReport,
  RevenueOrdersQuery,
  RevenueOrdersReport,
  RevenueQuery,
  RevenueReport,
  SalesSummaryQuery,
  SalesSummaryReport,
  SalesTaxQuery,
  SalesTaxReport,
} from '@/types/reports'

/** Query string without the empty lists. */
const search = (values: Record<string, string | number | string[]>) =>
  new URLSearchParams(Object.entries(values).flatMap(([k, v]) => (Array.isArray(v) ? (v.length > 0 ? [[k, v.join(',')]] : []) : [[k, String(v)]])))
type AllRows<Q> = Omit<Q, 'page' | 'pageSize'>

export const reportsService = {
  endOfDay: ({ date, store }: EndOfDayQuery) => {
    const params = new URLSearchParams({ date })
    if (store.length > 0) params.set('store', store.join(','))
    return apiRequest<EndOfDayReport>(`/reports/end-of-day?${params}`)
  },

  cashDrawers: ({ from, to, store }: CashDrawersQuery) => {
    const params = new URLSearchParams({ from, to })
    if (store.length > 0) params.set('store', store.join(','))
    return apiRequest<CashDrawersReport>(`/reports/cash-drawers?${params}`)
  },

  payouts: ({ from, to, sort, page, pageSize }: PayoutsQuery) =>
    apiRequest<PayoutsReport>(`/reports/payouts?${new URLSearchParams({ from, to, sort, page: String(page), pageSize: String(pageSize) })}`),
  /** Every payout in the range, for the Excel file. */
  allPayouts: (query: Omit<PayoutsQuery, 'page' | 'pageSize'>) => everyPage((page) => reportsService.payouts({ ...query, page, pageSize: 100 })),

  payoutTransactions: ({ from, to, sort, page, pageSize }: PayoutTransactionsQuery) =>
    apiRequest<PayoutTransactionsReport>(`/reports/payouts/transactions?${new URLSearchParams({ from, to, sort, page: String(page), pageSize: String(pageSize) })}`),
  allPayoutTransactions: (query: Omit<PayoutTransactionsQuery, 'page' | 'pageSize'>) =>
    everyPage((page) => reportsService.payoutTransactions({ ...query, page, pageSize: 100 })),

  refunds: ({ from, to, store, page, pageSize }: RefundsQuery) => {
    const params = new URLSearchParams({ from, to, page: String(page), pageSize: String(pageSize) })
    if (store.length > 0) params.set('store', store.join(','))
    return apiRequest<RefundsReport>(`/reports/refunds?${params}`)
  },
  allRefunds: (query: Omit<RefundsQuery, 'page' | 'pageSize'>) => everyPage((page) => reportsService.refunds({ ...query, page, pageSize: 100 })),

  transactions: ({ from, to, store, station, sort, page, pageSize }: LedgerQuery) => {
    const params = new URLSearchParams({ from, to, sort, page: String(page), pageSize: String(pageSize) })
    if (store.length > 0) params.set('store', store.join(','))
    if (station.length > 0) params.set('station', station.join(','))
    return apiRequest<LedgerReport>(`/reports/transactions?${params}`)
  },
  allTransactions: (query: Omit<LedgerQuery, 'page' | 'pageSize'>) => everyPage((page) => reportsService.transactions({ ...query, page, pageSize: 100 })),

  itemSales: (query: ItemSalesQuery) => apiRequest<ItemSalesReport>(`/reports/item-sales?${search({ ...query })}`),
  allItemSales: (query: AllRows<ItemSalesQuery>) => everyPage((page) => reportsService.itemSales({ ...query, page, pageSize: 100 })),

  revenue: (query: RevenueQuery) => apiRequest<RevenueReport>(`/reports/revenue?${search({ ...query })}`),
  allRevenueDays: (query: AllRows<RevenueQuery>) => everyPage((page) => reportsService.revenue({ ...query, page, pageSize: 100 })),
  revenueOrders: (query: RevenueOrdersQuery) => apiRequest<RevenueOrdersReport>(`/reports/revenue/orders?${search({ ...query })}`),
  allRevenueOrders: (query: AllRows<RevenueOrdersQuery>) => everyPage((page) => reportsService.revenueOrders({ ...query, page, pageSize: 100 })),

  salesTax: (query: SalesTaxQuery) => apiRequest<SalesTaxReport>(`/reports/sales-tax?${search({ ...query })}`),
  salesSummary: (query: SalesSummaryQuery) => apiRequest<SalesSummaryReport>(`/reports/sales-summary?${search({ ...query })}`),
}
