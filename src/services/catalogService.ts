import { apiRequest } from '@/services/http'
import type { CatalogCategoriesResponse, CatalogItemResponse, CatalogItemsResponse, CatalogItemTypesResponse, CustomItemTagsResponse } from '@/types/catalog'

export const catalogService = {
  categories: (q = '') => apiRequest<CatalogCategoriesResponse>(`/catalog/categories${q ? `?q=${encodeURIComponent(q)}` : ''}`),

  items: (params: { categoryId?: string; q?: string }) => {
    const search = new URLSearchParams()
    if (params.categoryId) search.set('categoryId', params.categoryId)
    if (params.q) search.set('q', params.q)
    return apiRequest<CatalogItemsResponse>(`/catalog/items?${search}`)
  },

  customItemTags: () => apiRequest<CustomItemTagsResponse>('/catalog/custom-item-tags'),

  itemTypes: () => apiRequest<CatalogItemTypesResponse>('/catalog/item-types'),

  item: (id: string) => apiRequest<CatalogItemResponse>(`/catalog/items/${encodeURIComponent(id)}`),
}
