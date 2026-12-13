import { everyPage } from '@/services/everyPage'
import { apiRequest } from '@/services/http'
import type { ProductionItemQuery, ProductionItemResponse, ProductionSummaryQuery, ProductionSummaryResponse } from '@/types/production'

export type ItemSource = 'production' | 'sales'

export const productionService = {
  summary: ({ from, to, store, q, sort, page, pageSize }: ProductionSummaryQuery) => {
    const params = new URLSearchParams({ from, to, sort, page: String(page), pageSize: String(pageSize) })
    if (store.length > 0) params.set('store', store.join(','))
    if (q) params.set('q', q)
    return apiRequest<ProductionSummaryResponse>(`/production/summary?${params}`)
  },
  /** The whole summary, for printing. */
  fullSummary: (query: Omit<ProductionSummaryQuery, 'page' | 'pageSize'>) =>
    everyPage((page) => productionService.summary({ ...query, page, pageSize: 100 })),

  /** `source` 'sales': the same view of what was sold, for Reports → Item Sales. */
  item: ({ key, from, to, store, options, sort, page, pageSize }: ProductionItemQuery, source: ItemSource = 'production') => {
    const params = new URLSearchParams({ key, from, to, sort, page: String(page), pageSize: String(pageSize) })
    if (store.length > 0) params.set('store', store.join(','))
    for (const [column, value] of Object.entries(options)) params.set(`option[${column}]`, value)
    return apiRequest<ProductionItemResponse>(`${source === 'sales' ? '/reports/item-sales/items' : '/production/items'}?${params}`)
  },
  /** Every matching line, for the Excel file. */
  fullItem: (query: Omit<ProductionItemQuery, 'page' | 'pageSize'>, source?: ItemSource) =>
    everyPage((page) => productionService.item({ ...query, page, pageSize: 100 }, source)),
}
