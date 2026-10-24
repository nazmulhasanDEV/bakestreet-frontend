import { apiRequest } from '@/services/http'
import type { CatalogExportResponse, CatalogListFiltersResponse, CatalogListQuery, CatalogListResponse, CreateCatalogItemRequest, CreateCatalogItemResponse, EditableCatalogItemResponse } from '@/types/catalog'

function search(query: CatalogListQuery, extra: Record<string, string> = {}) {
  const s = new URLSearchParams({ status: query.status, ...extra })
  if (query.q) s.set('q', query.q)
  for (const v of query.categories ?? []) s.append('category', v)
  for (const v of query.channels ?? []) s.append('channel', v)
  for (const v of query.fields ?? []) s.append('field', v)
  for (const v of query.salesTax ?? []) s.append('salesTax', v)
  return s
}

export const catalogListService = {
  list: (query: CatalogListQuery) => apiRequest<CatalogListResponse>(`/catalog/list?${search(query, { page: String(query.page ?? 1) })}`),
  /** Every matching item with its export columns, for the Excel download. */
  export: (query: CatalogListQuery) => apiRequest<CatalogExportResponse>(`/catalog/export?${search(query)}`),
  create: (input: CreateCatalogItemRequest) => apiRequest<CreateCatalogItemResponse>('/catalog/items', { method: 'POST', body: JSON.stringify(input) }),
  /** An item as the Add Item form fills it in, for Edit and Duplicate. */
  editable: (id: string) => apiRequest<EditableCatalogItemResponse>(`/catalog/items/${encodeURIComponent(id)}/edit`),
  update: (id: string, input: CreateCatalogItemRequest) =>
    apiRequest<CreateCatalogItemResponse>(`/catalog/items/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(input) }),
  filters: () => apiRequest<CatalogListFiltersResponse>('/catalog/list/filters'),
}
