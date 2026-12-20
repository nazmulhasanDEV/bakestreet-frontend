import { apiRequest } from '@/services/http'
import type { CatalogSizesResponse, CreateSizeRequest, CreateSizeResponse, CreateCategoryRequest, CreateCategoryResponse, CatalogExportResponse, CatalogListFiltersResponse, CatalogListQuery, CatalogListResponse, CreateCatalogItemRequest, CreateCatalogItemResponse, EditableCatalogItemResponse } from '@/types/catalog'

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
  /** ⋮ → Duplicate → Save: adds the copy as the form has it (keeping the original's categories and CUSTOM tiles). */
  duplicate: (id: string, input: CreateCatalogItemRequest) =>
    apiRequest<CreateCatalogItemResponse>(`/catalog/items/${encodeURIComponent(id)}/duplicate`, { method: 'POST', body: JSON.stringify(input) }),
  /** An item as the Add Item form fills it in, for Edit and Duplicate. */
  editable: (id: string) => apiRequest<EditableCatalogItemResponse>(`/catalog/items/${encodeURIComponent(id)}/edit`),
  update: (id: string, input: CreateCatalogItemRequest) =>
    apiRequest<CreateCatalogItemResponse>(`/catalog/items/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(input) }),
  filters: () => apiRequest<CatalogListFiltersResponse>('/catalog/list/filters'),
  /** Variant Details → Size: the standard sizes plus the user's own. */
  sizes: () => apiRequest<CatalogSizesResponse>('/catalog/sizes'),
  /** A size of the user's own (only they see it). Sizes typed in and saved with an item are kept the same way. */
  createSize: (name: string) => apiRequest<CreateSizeResponse>('/catalog/sizes', { method: 'POST', body: JSON.stringify({ name } satisfies CreateSizeRequest) }),

  createCategory: (name: string) =>
    apiRequest<CreateCategoryResponse>('/catalog/categories', { method: 'POST', body: JSON.stringify({ name } satisfies CreateCategoryRequest) }),
}
